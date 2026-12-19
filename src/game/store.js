// src/game/store.js
// Le "pont" entre le moteur (règles du jeu) et l'interface (Svelte).
// - `etat` est la boîte qui contient toute la partie : l'interface s'y abonne avec $etat.
// - Chaque fonction exportée = une action possible (ajouter un joueur, voter...).
// - On sauvegarde la partie dans le navigateur pour survivre à un rechargement de page.

import { writable, get } from 'svelte/store';
import * as moteur from './engine.js';

const CLE_PARTIE = 'deux-verites:partie';
const CLE_JOUEURS = 'deux-verites:joueurs';

function lireJoueursSauvegardes() {
  try {
    return JSON.parse(localStorage.getItem(CLE_JOUEURS) || '[]');
  } catch {
    return [];
  }
}

function charger() {
  try {
    const brut = sessionStorage.getItem(CLE_PARTIE);
    if (brut) {
      const sauvegarde = JSON.parse(brut);
      if (sauvegarde && sauvegarde.version === moteur.VERSION_ETAT) return sauvegarde;
    }
  } catch {
    // sauvegarde illisible : on repart de zéro
  }
  const e = moteur.nouvelEtat();
  moteur.restaurerJoueurs(e, lireJoueursSauvegardes());
  return e;
}

function sauvegarder(e) {
  try {
    sessionStorage.setItem(CLE_PARTIE, JSON.stringify(e));
    // La liste des joueurs du salon est retenue d'une partie à l'autre (sauf partie de test).
    if (!e.demo && e.phase === 'lobby') {
      const liste = e.joueurs.map((j) => ({ nom: j.nom, avatar: j.avatar }));
      localStorage.setItem(CLE_JOUEURS, JSON.stringify(liste));
    }
  } catch {
    // stockage indisponible (navigation privée...) : le jeu fonctionne quand même
  }
}

export const etat = writable(charger());

// Applique une action sur une copie de l'état, puis publie le résultat.
function agir(action) {
  const copie = structuredClone(get(etat));
  const retour = action(copie);
  etat.set(copie);
  sauvegarder(copie);
  return retour;
}

// ----- Actions -----
export const ajouterJoueur = (nom, avatar) => agir((e) => moteur.ajouterJoueur(e, nom, avatar));
export const retirerJoueur = (id) => agir((e) => moteur.retirerJoueur(e, id));
export const reglage = (cle, valeur) => agir((e) => moteur.changerReglage(e, cle, valeur));
export const demarrer = () => agir((e) => moteur.demarrerEcriture(e));
export const chargerDemo = () => agir((e) => moteur.chargerDemo(e));
export const soumettreCarte = (textes, indexFausse, indexCachee) =>
  agir((e) => moteur.soumettreCarte(e, textes, indexFausse, indexCachee));
export const confirmerPassage = () => agir((e) => moteur.confirmerPassage(e));
export const commencerVote = () => agir((e) => moteur.commencerVote(e));
export const utiliserJoker = () => agir((e) => moteur.utiliserJoker(e));
export const soumettreVote = (vote) => agir((e) => moteur.soumettreVote(e, vote));
export const avancerRevelation = () => agir((e) => moteur.avancerRevelation(e));
export const mancheSuivante = () => agir((e) => moteur.mancheSuivante(e));
export const rejouer = () => agir((e) => moteur.rejouer(e));
export const nouvellePartie = () =>
  agir((e) => {
    const etaitDemo = e.demo;
    moteur.nouvellePartie(e);
    // Après une partie de test, on retrouve les vrais joueurs du salon.
    if (etaitDemo) moteur.restaurerJoueurs(e, lireJoueursSauvegardes());
  });
