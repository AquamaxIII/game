// src/game/essai.js
// Joue des parties complètes au hasard, SANS interface, pour vérifier que le moteur tient la route.
// Lancement :  node src/game/essai.js

import * as moteur from './engine.js';

function choisir(tableau) {
  return tableau[Math.floor(Math.random() * tableau.length)];
}

function simuler(mode, nbJoueurs) {
  const etat = moteur.nouvelEtat();
  etat.reglages.mode = mode;
  etat.reglages.minuteur = 0;
  moteur.AVATARS.slice(0, nbJoueurs).forEach((a, i) => moteur.ajouterJoueur(etat, `Joueur${i + 1}`, a.id));

  moteur.demarrerEcriture(etat);
  while (etat.phase === 'ecriture') {
    moteur.confirmerPassage(etat);
    const erreur = moteur.soumettreCarte(etat, ['Vrai un', 'Vrai deux', 'Faux trois'], 2, mode === 'inconnue' ? 0 : null);
    if (erreur) throw new Error(erreur);
  }

  const evenements = [];
  let cumul = 0; // total des points distribués, calculé à part pour vérifier les scores
  while (etat.phase !== 'final') {
    if (etat.phase === 'evenement') {
      evenements.push(etat.manche.evenement.type);
      moteur.commencerVote(etat);
    }
    if (etat.phase === 'vote') {
      moteur.confirmerPassage(etat);
      if (Math.random() < 0.3) moteur.utiliserJoker(etat);
      moteur.soumettreVote(etat, {
        choixFausse: choisir([0, 1, 2]),
        choixAuteur: choisir(etat.joueurs).id,
        fractionTemps: Math.random(),
      });
    } else if (etat.phase === 'revelation') {
      cumul += Object.values(etat.resultat.deltas).reduce((s, d) => s + d, 0);
      const somme = etat.joueurs.reduce((s, j) => s + j.score, 0);
      if (somme !== cumul) throw new Error('Les points ne collent pas');
      moteur.mancheSuivante(etat);
    }
  }
  return { etat, evenements };
}

let parties = 0;
for (const mode of ['classique', 'inconnue']) {
  for (let n = moteur.MIN_JOUEURS; n <= moteur.MAX_JOUEURS; n++) {
    for (let k = 0; k < 40; k++) {
      simuler(mode, n);
      parties += 1;
    }
  }
}
console.log(`${parties} parties simulées sans erreur ✅`);

const { etat, evenements } = simuler('classique', 5);
console.log('\nExemple de partie à 5 joueurs :');
console.log('Événements tirés :', evenements.length ? evenements.join(', ') : 'aucun');
for (const j of moteur.classement(etat.joueurs)) {
  console.log(`${j.rang}. ${moteur.emojiAvatar(j.avatar)} ${j.nom} — ${j.score} pts`);
}
