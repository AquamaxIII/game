// src/game/reseau.js
// Le côté « téléphone » de la connexion : il parle au serveur par WebSocket.
//
// - `vue`    : tout ce que le serveur m'autorise à voir (l'interface s'y abonne avec $vue)
// - `lien`   : l'état de la connexion (connexion, connecté, reconnexion, erreur)
// - les fonctions exportées = les actions possibles (voter, écrire sa carte...)
//
// Si la connexion saute (téléphone verrouillé, réseau coupé), on se reconnecte tout seul
// avec le jeton secret retenu pour ce salon : on retrouve sa place dans la partie.

import { writable, readable } from 'svelte/store';
import { SERVEUR } from '../config.js';
import { genererCode } from './commun.js';

const CLE_SESSION = 'deux-verites:session'; // par onglet : on peut tester avec plusieurs onglets
const CLE_PROFIL = 'deux-verites:profil'; // pseudo et avatar retenus d'une visite à l'autre

export const vue = writable(null);
export const lien = writable({ statut: 'inactif', erreur: '' });
export const info = writable('');
export const derniereReaction = writable(null);

// Décalage entre l'horloge du téléphone et celle du serveur (pour les minuteurs).
let decalage = 0;
export const maintenant = () => Date.now() - decalage;
export const horloge = readable(Date.now(), (set) => {
  const id = setInterval(() => set(maintenant()), 100);
  return () => clearInterval(id);
});

let ws = null;
let session = null; // { code, jeton, nom, avatar, id }
let voulu = false; // vrai tant que le joueur veut être connecté
let essai = 0;
let creation = null; // pendant la création d'un salon : { nom, avatar, tentatives }
let aConnecte = false; // vrai dès que le serveur nous a accueillis (sinon on abandonne après quelques essais)
let minuteurPing = null;
let minuteurReco = null;
let minuteurInfo = null;

// ---------- Stockage local ----------

export function lireProfil() {
  try {
    return JSON.parse(localStorage.getItem(CLE_PROFIL) || '{}') || {};
  } catch {
    return {};
  }
}

function sauverProfil(nom, avatar) {
  try {
    localStorage.setItem(CLE_PROFIL, JSON.stringify({ nom, avatar }));
  } catch {
    // stockage indisponible : tant pis
  }
}

function lireSession() {
  try {
    return JSON.parse(sessionStorage.getItem(CLE_SESSION) || 'null');
  } catch {
    return null;
  }
}

function ecrireSession() {
  try {
    sessionStorage.setItem(CLE_SESSION, JSON.stringify(session));
  } catch {
    // idem
  }
}

function effacerSession() {
  try {
    sessionStorage.removeItem(CLE_SESSION);
  } catch {
    // idem
  }
}

// ---------- Connexion ----------

function adresse(code) {
  const hote = SERVEUR || location.host;
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  return `${proto}://${hote}/ws/${code}`;
}

function fermerSocket() {
  clearInterval(minuteurPing);
  const s = ws;
  ws = null; // les anciens sockets ne déclenchent plus de reconnexion
  try {
    s?.close();
  } catch {
    // déjà fermé
  }
}

function ouvrir(creer) {
  voulu = true;
  fermerSocket();
  lien.set({ statut: essai === 0 ? 'connexion' : 'reconnexion', erreur: '' });
  const socket = new WebSocket(adresse(session.code));
  ws = socket;

  socket.onopen = () => {
    if (socket !== ws) return; // connexion déjà remplacée
    socket.send(
      JSON.stringify({ t: 'rejoindre', jeton: session.jeton ?? null, nom: session.nom, avatar: session.avatar, creer }),
    );
    clearInterval(minuteurPing);
    minuteurPing = setInterval(() => {
      if (socket.readyState === 1) socket.send('ping'); // garde la connexion éveillée
    }, 25000);
  };
  socket.onmessage = (e) => {
    if (socket !== ws) return; // message d'une ancienne connexion : on l'ignore
    if (e.data === 'pong') return;
    let m;
    try {
      m = JSON.parse(e.data);
    } catch {
      return;
    }
    recevoir(m);
  };
  socket.onclose = () => {
    if (socket !== ws) return;
    clearInterval(minuteurPing);
    ws = null;
    if (voulu) programmerReconnexion();
  };
  socket.onerror = () => {};
}

function programmerReconnexion() {
  clearTimeout(minuteurReco);
  // Jamais réussi à se connecter : le serveur est sans doute injoignable, on le dit au joueur.
  if (!aConnecte && essai >= 3) {
    abandonner('Impossible de joindre le serveur du jeu. Vérifie ta connexion, puis réessaie.');
    return;
  }
  lien.set({ statut: 'reconnexion', erreur: '' });
  const delai = Math.min(1000 * 2 ** Math.min(essai, 3), 8000);
  essai += 1;
  minuteurReco = setTimeout(() => {
    if (voulu && session) ouvrir(false);
  }, delai);
}

function afficherInfo(texte) {
  info.set(texte);
  clearTimeout(minuteurInfo);
  minuteurInfo = setTimeout(() => info.set(''), 4000);
}

function abandonner(message) {
  voulu = false;
  clearTimeout(minuteurReco);
  effacerSession();
  session = null;
  creation = null;
  fermerSocket();
  vue.set(null);
  lien.set({ statut: 'inactif', erreur: message || '' });
}

function recevoir(m) {
  switch (m.t) {
    case 'bienvenue':
      aConnecte = true;
      session.jeton = m.jeton;
      session.id = m.id;
      ecrireSession();
      essai = 0;
      creation = null;
      lien.set({ statut: 'connecte', erreur: '' });
      break;
    case 'etat':
      decalage = Date.now() - m.vue.serveurMs;
      vue.set(m.vue);
      break;
    case 'reaction':
      derniereReaction.set({ ...m, n: Math.random() });
      break;
    case 'info':
      afficherInfo(m.message);
      break;
    case 'erreur':
      // Code déjà pris pendant une création : on en essaie simplement un autre.
      if (m.code === 'pris' && creation && creation.tentatives < 6) {
        creation.tentatives += 1;
        session = { code: genererCode(), jeton: null, nom: creation.nom, avatar: creation.avatar };
        ouvrir(true);
        return;
      }
      abandonner(m.message || 'Connexion impossible.');
      break;
  }
}

// Quand le téléphone se réveille, on se reconnecte sans attendre.
if (typeof document !== 'undefined') {
  const reveil = () => {
    if (voulu && session && !ws) {
      clearTimeout(minuteurReco);
      ouvrir(false);
    }
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') reveil();
  });
  window.addEventListener('online', reveil);
}

// ---------- Actions publiques ----------

export function creerSalon(nom, avatar) {
  sauverProfil(nom, avatar);
  essai = 0;
  aConnecte = false;
  creation = { nom, avatar, tentatives: 0 };
  session = { code: genererCode(), jeton: null, nom, avatar };
  ouvrir(true);
}

export function rejoindreSalon(code, nom, avatar) {
  sauverProfil(nom, avatar);
  essai = 0;
  aConnecte = false;
  creation = null;
  session = { code: String(code).toUpperCase(), jeton: null, nom, avatar };
  ouvrir(false);
}

// Au chargement de la page : on reprend la partie en cours dans cet onglet, s'il y en a une.
export function reprendre() {
  const s = lireSession();
  if (!s?.code || !s?.jeton) return false;
  session = s;
  essai = 0;
  aConnecte = false;
  ouvrir(false);
  return true;
}

export function envoyer(message) {
  if (ws && ws.readyState === 1) ws.send(JSON.stringify(message));
}

export function quitter() {
  envoyer({ t: 'quitter' });
  voulu = false;
  clearTimeout(minuteurReco);
  effacerSession();
  session = null;
  fermerSocket();
  vue.set(null);
  lien.set({ statut: 'inactif', erreur: '' });
}

export const reglage = (cle, valeur) => envoyer({ t: 'reglage', cle, valeur });
export const ajouterBot = () => envoyer({ t: 'ajouterBot' });
export const retirer = (id) => envoyer({ t: 'retirer', id });
export const demarrer = () => envoyer({ t: 'demarrer' });
export const envoyerCarte = (textes, indexFausse, indexCachee) => envoyer({ t: 'carte', textes, indexFausse, indexCachee });
export const envoyerPlaidoirie = (texte) => envoyer({ t: 'plaidoirie', texte });
export const utiliserJoker = () => envoyer({ t: 'joker' });
export const voter = (choixFausse, choixAuteur) => envoyer({ t: 'vote', choixFausse, choixAuteur });
export const suivant = () => envoyer({ t: 'suivant' });
export const rejouer = () => envoyer({ t: 'rejouer' });
export const retourSalon = () => envoyer({ t: 'salon' });

let derniereEnvoyee = 0;
export function reagir(emoji) {
  const t = Date.now();
  if (t - derniereEnvoyee < 300) return;
  derniereEnvoyee = t;
  envoyer({ t: 'reaction', emoji });
}
