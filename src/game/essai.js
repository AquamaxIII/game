// src/game/essai.js
// Simule des parties complètes SANS réseau, avec une fausse horloge, pour vérifier :
//  - que les règles tiennent (phases, points, événements, joueurs fictifs, déconnexions) ;
//  - que les joueurs ne reçoivent JAMAIS d'information secrète avant l'heure.
// Lancement :  npm run essai

import * as salon from '../../serveur/salon.js';
import { AVATARS, melanger } from './commun.js';

const choisir = (t) => t[Math.floor(Math.random() * t.length)];

function simuler({ mode, humains, bots, deconnexion = false }) {
  let t = 1_000_000;
  const etat = salon.nouveauSalon('ABCD', t);
  etat.reglages.mode = mode;
  const joueurs = [];
  for (let i = 0; i < humains; i++) {
    const r = salon.rejoindre(etat, { nom: `H${i}`, avatar: AVATARS[i].id }, t);
    if (r.erreur) throw new Error(r.message);
    joueurs.push(r.joueur);
  }
  const hote = joueurs[0];
  for (let i = 0; i < bots; i++) salon.traiter(etat, hote.id, { t: 'ajouterBot' }, t);
  const erreur = salon.traiter(etat, hote.id, { t: 'demarrer' }, t);
  if (erreur) throw new Error(erreur);

  const evenements = new Set();
  const attendu = { fuite: 0 };
  let cumul = 0;

  // Contrôle de confidentialité : aucune vue ne doit contenir un jeton, ni le mensonge trop tôt.
  function verifierVues() {
    for (const j of joueurs) {
      const brut = JSON.stringify(salon.vuePour(etat, j.id, t));
      if (brut.includes('jeton')) throw new Error('Fuite : un jeton est visible');
      for (const jj of joueurs) if (brut.includes(jj.jeton)) throw new Error('Fuite : un jeton est dans une vue');
      const m = etat.manche;
      if (m && (etat.phase === 'vote' || etat.phase === 'evenement' || (etat.phase === 'revelation' && etat.etapeRevelation === 0))) {
        const v = salon.vuePour(etat, j.id, t).manche;
        const carte = etat.cartes[m.auteurId];
        if (j.id !== m.auteurId) {
          if (v.indexFausse !== null) throw new Error('Fuite : indexFausse visible avant la révélation');
          if (v.auteurId !== null) throw new Error('Fuite : auteur visible avant la révélation');
          if (carte.indexCachee !== null && v.affirmations[carte.indexCachee].texte !== null) throw new Error('Fuite : texte caché visible');
          if (JSON.stringify(v).includes('"fausse"')) throw new Error('Fuite : drapeau "fausse" visible');
        }
      }
    }
  }

  let garde = 0;
  while (etat.phase !== 'final' && garde++ < 600) {
    verifierVues();
    if (etat.phase === 'ecriture') {
      for (const j of joueurs) {
        if (deconnexion && j === joueurs[humains - 1] && humains > 1) continue; // lui n'écrira pas
        const m = mode === 'inconnue' ? 0 : null;
        const err = salon.traiter(etat, j.id, { t: 'carte', textes: [`Vrai ${j.nom}`, `Faux ${j.nom}`, `Aussi vrai ${j.nom}`], indexFausse: 1, indexCachee: m }, t);
        if (err) throw new Error(err);
      }
      if (etat.phase === 'ecriture') { t = etat.echeance + 1; salon.reveil(etat, t); } // le temps s'écoule
    } else if (etat.phase === 'evenement') {
      evenements.add(etat.manche.evenement.type);
      if (etat.manche.evenement.type === 'sosie') {
        const s = joueurs.find((j) => j.id === etat.manche.evenement.sosieId);
        if (s) salon.traiter(etat, s.id, { t: 'plaidoirie', texte: 'Faites-moi confiance.' }, t);
      }
      if (etat.phase === 'evenement') { t = etat.echeance + 1; salon.reveil(etat, t); }
    } else if (etat.phase === 'vote') {
      const m = etat.manche;
      for (const j of joueurs) {
        if (!m.votants.includes(j.id) || m.votes.some((v) => v.votantId === j.id)) continue;
        if (Math.random() < 0.3) salon.traiter(etat, j.id, { t: 'joker' }, t);
        const cibles = etat.joueurs.filter((x) => x.id !== j.id && !x.spectateur);
        t += 500;
        salon.traiter(etat, j.id, { t: 'vote', choixFausse: choisir([0, 1, 2]), choixAuteur: choisir(cibles).id }, t);
      }
      if (etat.phase === 'vote') { t = (etat.echeance ?? t) + 1; salon.reveil(etat, t); }
    } else if (etat.phase === 'revelation') {
      const avant = etat.etapeRevelation;
      t = etat.echeance + 1;
      salon.reveil(etat, t);
      if (avant === 2) {
        // Les points viennent d'être ajoutés aux scores.
        cumul += Object.values(etat.resultat.deltas).reduce((s, d) => s + d, 0);
        const somme = etat.joueurs.reduce((s, j) => s + j.score, 0);
        if (somme !== cumul) throw new Error(`Les points ne collent pas : ${somme} au lieu de ${cumul}`);
      }
    } else {
      throw new Error('Phase inattendue : ' + etat.phase);
    }
  }
  if (etat.phase !== 'final') throw new Error('La partie ne se termine pas');
  verifierVues();
  return { etat, evenements, joueurs };
}

let parties = 0;
const vus = new Set();
for (const mode of ['classique', 'inconnue']) {
  for (const [humains, bots] of [[1, 2], [1, 7], [2, 1], [3, 0], [4, 2], [8, 0]]) {
    for (let k = 0; k < 25; k++) {
      const { evenements } = simuler({ mode, humains, bots });
      evenements.forEach((e) => vus.add(e));
      parties++;
    }
  }
}
// Un joueur qui n'écrit pas devient spectateur, la partie continue.
for (let k = 0; k < 20; k++) {
  simuler({ mode: 'classique', humains: 4, bots: 0, deconnexion: true });
  parties++;
}

// Si TOUS les joueurs se déconnectent, la partie se met en pause (elle ne s'annule pas),
// et reprend quand quelqu'un revient avec son jeton.
function testerPause(phaseVisee) {
  let t = 5_000_000;
  const etat = salon.nouveauSalon('PAUS', t);
  const a = salon.rejoindre(etat, { nom: 'A', avatar: AVATARS[0].id }, t).joueur;
  const b = salon.rejoindre(etat, { nom: 'B', avatar: AVATARS[1].id }, t).joueur;
  salon.traiter(etat, a.id, { t: 'ajouterBot' }, t);
  salon.traiter(etat, a.id, { t: 'demarrer' }, t);
  const carte = (j) => ({ t: 'carte', textes: [`Un ${j.nom}`, `Deux ${j.nom}`, `Trois ${j.nom}`], indexFausse: 0, indexCachee: null });
  salon.traiter(etat, a.id, carte(a), t);
  if (phaseVisee === 'vote') {
    salon.traiter(etat, b.id, carte(b), t);
    if (etat.phase === 'evenement') salon.traiter(etat, a.id, { t: 'suivant' }, t);
  }
  const avant = etat.phase;
  salon.deconnecter(etat, a.id, t);
  salon.deconnecter(etat, b.id, t);
  if (etat.phase !== avant) throw new Error(`Pause : la phase a changé (${avant} → ${etat.phase}) quand tout le monde est parti`);
  t += 3600_000; // une heure plus tard, toujours personne : rien ne bouge
  if (salon.reveil(etat, t) !== 'ok' || etat.phase !== avant) throw new Error('Pause : le jeu a avancé sans joueurs');
  const retour = salon.rejoindre(etat, { jeton: b.jeton }, t);
  if (!retour.joueur || etat.phase !== avant) throw new Error('Pause : le retour avec le jeton a échoué');
  if (etat.echeance !== null && etat.echeance <= t) throw new Error('Pause : le minuteur n’a pas été relancé au retour');
}
// Un joueur qui perd sa connexion quelques secondes garde sa place ; au-delà de 15 s il est écarté.
function testerGrace(retourRapide) {
  let t = 7_000_000;
  const etat = salon.nouveauSalon('GRAC', t);
  const [a, b, c] = ['A', 'B', 'C'].map((n, i) => salon.rejoindre(etat, { nom: n, avatar: AVATARS[i].id }, t).joueur);
  salon.traiter(etat, a.id, { t: 'demarrer' }, t);
  const carte = (j) => ({ t: 'carte', textes: [`Un ${j.nom}`, `Deux ${j.nom}`, `Trois ${j.nom}`], indexFausse: 0, indexCachee: null });
  salon.traiter(etat, a.id, carte(a), t);
  salon.traiter(etat, b.id, carte(b), t);
  salon.deconnecter(etat, c.id, t); // C perd sa connexion sans avoir écrit
  if (etat.phase !== 'ecriture') throw new Error('Grâce : la partie a démarré sans attendre C');
  if (etat.verifierA !== t + 15000) throw new Error('Grâce : le prochain contrôle devrait être dans 15 s');
  if (retourRapide) {
    t += 5000;
    salon.rejoindre(etat, { jeton: c.jeton }, t);
    salon.traiter(etat, c.id, carte(c), t);
    if (etat.phase === 'ecriture') throw new Error('Grâce : C est revenu et a écrit, la partie devrait démarrer');
    if (etat.ordre.length !== 3) throw new Error('Grâce : C devrait jouer');
  } else {
    t += 16000;
    salon.reveil(etat, t);
    if (etat.phase === 'ecriture') throw new Error('Grâce : après 15 s, C aurait dû être écarté');
    if (etat.phase === 'attente') return; // 2 cartes seulement : la partie est annulée, c'est normal
  }
}
// Onglet fermé : on récupère sa place avec le même pseudo, mais pas celle de quelqu'un qui est en ligne.
function testerReprisePseudo(phaseVisee) {
  let t = 9_000_000;
  const etat = salon.nouveauSalon('PSEU', t);
  const a = salon.rejoindre(etat, { nom: 'Alice', avatar: AVATARS[0].id }, t).joueur;
  const b = salon.rejoindre(etat, { nom: 'Bob', avatar: AVATARS[1].id }, t).joueur;
  salon.traiter(etat, a.id, { t: 'ajouterBot' }, t);
  if (phaseVisee === 'ecriture') salon.traiter(etat, a.id, { t: 'demarrer' }, t);
  salon.deconnecter(etat, b.id, t);
  const conflit = salon.rejoindre(etat, { nom: 'alice', avatar: AVATARS[5].id }, t);
  if (!conflit.erreur) throw new Error('Pseudo : on ne doit pas pouvoir prendre la place de quelqu’un qui est en ligne');
  const ancienJeton = b.jeton;
  const retour = salon.rejoindre(etat, { nom: 'bob', avatar: AVATARS[6].id }, t + 1000);
  if (!retour.joueur || retour.joueur.id !== b.id || !retour.joueur.connecte) throw new Error('Pseudo : la place de Bob n’a pas été récupérée');
  if (retour.joueur.jeton === ancienJeton) throw new Error('Pseudo : un nouveau jeton aurait dû être émis');
  if (etat.joueurs.filter((j) => j.nom === 'Bob').length !== 1) throw new Error('Pseudo : doublon créé');
}
testerReprisePseudo('attente');
testerReprisePseudo('ecriture');
console.log('Reprise de sa place avec le même pseudo ✅');
testerGrace(true);
testerGrace(false);
console.log('Délai de grâce de 15 s pour les déconnexions courtes ✅');
testerPause('ecriture');
testerPause('vote');
console.log('Pause quand tout le monde se déconnecte, reprise au retour ✅');
console.log(`${parties} parties simulées sans erreur ✅`);
console.log(`Événements vus : ${[...vus].sort().join(', ')}`);

const { etat } = simuler({ mode: 'classique', humains: 2, bots: 3 });
console.log('\nExemple (2 humains + 3 joueurs fictifs) :');
const rangs = [...etat.joueurs].sort((a, b) => b.score - a.score);
rangs.forEach((j, i) => console.log(`${i + 1}. ${j.bot ? '🤖' : '🧑'} ${j.nom} : ${j.score} pts`));
