// src/game/scoring.js
// Le barème du jeu. Tout se règle ici, nulle part ailleurs.

export const BAREME = {
  fausseTrouvee: 100,            // le joueur a désigné la vraie affirmation fausse
  auteurDemasque: 100,           // valeur de base, ajustée selon le nombre de joueurs
  bonusLesDeux: 50,              // fausse trouvée ET auteur démasqué
  parJoueurTrompe: 50,           // l'auteur gagne ça par joueur qui n'a pas trouvé sa fausse
  multiplicateurMancheFinale: 2, // appliqué à tous les points de la dernière manche (1 = désactivé)

  // --- Nouveautés de la version 1 ---
  jokerCoefficient: 0.5,                          // points du mensonge trouvé ×0,5 si le joker est utilisé
  serie: { seuil: 2, parTour: 25, max: 100 },     // bonus pour les mensonges trouvés d'affilée
  sosieTrompe: 100,              // événement Sosie : par joueur qui a cru que le sosie était l'auteur
  sosieRate: 50,                 // événement Sosie : bonus du vrai auteur si personne n'a cru le sosie
  plume: 50,                     // événement Corbeau : bonus des derniers du classement
};

// Trouver la fausse = 1 chance sur 3. Trouver l'auteur = 1 chance sur (N-1).
// On pondère pour que les deux restent aussi "rentables" l'un que l'autre.
export function pointsAuteurDemasque(nbJoueurs) {
  return Math.round((BAREME.auteurDemasque * (nbJoueurs - 1)) / 3);
}

// Détail des points d'un joueur qui vote sur la carte de quelqu'un d'autre.
// Chaque ligne est déjà multipliée et arrondie : le total est toujours la somme exacte des lignes.
export function detailDuVote({
  fausseTrouvee,
  auteurDemasque,
  nbJoueurs,
  jokerUtilise = false,
  multiplicateur = 1,
}) {
  const lignes = [];
  if (fausseTrouvee) {
    const base = BAREME.fausseTrouvee * (jokerUtilise ? BAREME.jokerCoefficient : 1);
    lignes.push({ cle: jokerUtilise ? 'fausseJoker' : 'fausse', points: Math.round(base * multiplicateur) });
  }
  if (auteurDemasque) {
    lignes.push({ cle: 'auteur', points: Math.round(pointsAuteurDemasque(nbJoueurs) * multiplicateur) });
  }
  if (fausseTrouvee && auteurDemasque) {
    lignes.push({ cle: 'combo', points: Math.round(BAREME.bonusLesDeux * multiplicateur) });
  }
  return lignes;
}

export function pointsDuVote(parametres) {
  return detailDuVote(parametres).reduce((somme, ligne) => somme + ligne.points, 0);
}

// Points de l'auteur d'une carte.
export function pointsDeLAuteur({ nbJoueursTrompes, multiplicateur = 1 }) {
  return Math.round(nbJoueursTrompes * BAREME.parJoueurTrompe * multiplicateur);
}

// Bonus de série : 2 mensonges trouvés d'affilée = +25, 3 = +50, ... plafonné à +100.
export function bonusDeSerie(serie) {
  if (serie < BAREME.serie.seuil) return 0;
  const bonus = (serie - BAREME.serie.seuil + 1) * BAREME.serie.parTour;
  return Math.min(bonus, BAREME.serie.max);
}
