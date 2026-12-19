// src/game/engine.js
// Le moteur du jeu : toutes les règles, SANS aucun code d'interface.
// Les fonctions modifient directement l'objet "etat" qu'on leur donne.
// Plus tard, ce même fichier tournera sur le serveur pour les parties en ligne.

import { BAREME, detailDuVote, pointsDeLAuteur, bonusDeSerie } from './scoring.js';

export const VERSION_ETAT = 1;
export const MIN_JOUEURS = 3;
export const MAX_JOUEURS = 8;
export const FORMES = ['▲', '◆', '●', '■'];

export const AVATARS = [
  { id: 'renard', emoji: '🦊', nom: 'Renard' },
  { id: 'panda', emoji: '🐼', nom: 'Panda' },
  { id: 'grenouille', emoji: '🐸', nom: 'Grenouille' },
  { id: 'hibou', emoji: '🦉', nom: 'Hibou' },
  { id: 'pieuvre', emoji: '🐙', nom: 'Pieuvre' },
  { id: 'licorne', emoji: '🦄', nom: 'Licorne' },
  { id: 'tortue', emoji: '🐢', nom: 'Tortue' },
  { id: 'dino', emoji: '🦖', nom: 'Dinosaure' },
  { id: 'pingouin', emoji: '🐧', nom: 'Pingouin' },
  { id: 'lion', emoji: '🦁', nom: 'Lion' },
  { id: 'abeille', emoji: '🐝', nom: 'Abeille' },
  { id: 'papillon', emoji: '🦋', nom: 'Papillon' },
  { id: 'cactus', emoji: '🌵', nom: 'Cactus' },
  { id: 'champignon', emoji: '🍄', nom: 'Champignon' },
  { id: 'robot', emoji: '🤖', nom: 'Robot' },
  { id: 'alien', emoji: '👾', nom: 'Alien' },
];

export const MODES = {
  classique: {
    nom: 'Classique',
    description: 'Trouve le mensonge parmi les trois affirmations.',
  },
  inconnue: {
    nom: '1, 2 ou l’inconnue',
    description: 'L’auteur cache une affirmation. Le mensonge est-il parmi les deux visibles, ou est-ce l’inconnue ?',
  },
};

export const EVENEMENTS = {
  sosie: { nom: 'Le Sosie', emoji: '🎭' },
  eclipse: { nom: 'L’Éclipse', emoji: '🌘' },
  corbeau: { nom: 'Le Corbeau', emoji: '🪶' },
};

export const IDEES = [
  'Un pays où tu as déjà mis les pieds',
  'Un record ou un exploit personnel',
  'Un métier étrange que tu as fait',
  'Une peur bizarre',
  'Un objet que tu as perdu',
  'Un plat que tu n’as jamais goûté',
  'Une célébrité que tu as croisée',
  'Un animal que tu as déjà touché',
  'Une blessure ou un accident',
  'Un talent caché',
  'Un souvenir d’enfance',
  'Une manie secrète',
  'Un endroit où tu as dormi',
  'Un sport que tu as essayé',
  'Un objet que tu gardes depuis toujours',
  'Un truc que tu as raté en public',
];

const LIBELLES = {
  fausse: 'Mensonge trouvé',
  fausseJoker: 'Mensonge trouvé (joker)',
  auteur: 'Auteur démasqué',
  combo: 'Combo',
};

const DEMO_JOUEURS = [
  { nom: 'Aïcha', avatar: 'renard' },
  { nom: 'Bruno', avatar: 'panda' },
  { nom: 'Chloé', avatar: 'grenouille' },
  { nom: 'Dan', avatar: 'hibou' },
];

// Chaque carte : 3 affirmations, la première est le mensonge (on mélange ensuite).
const DEMO_CARTES = [
  ['J’ai gagné un concours de pâtisserie à 12 ans.', 'J’ai déjà dormi dans un igloo.', 'Je parle trois langues couramment.'],
  ['J’ai serré la main d’un président.', 'Je n’ai jamais mangé de fromage.', 'J’ai sauté en parachute.'],
  ['J’ai fait de la figuration dans un film.', 'J’ai peur des pigeons.', 'J’ai déjà traversé une rivière à la nage en vêtements.'],
  ['Je sais jongler avec cinq balles.', 'J’ai visité plus de vingt pays.', 'J’ai gardé mon premier doudou.'],
];

// ---------- Petits outils ----------

function melanger(tableau) {
  const t = [...tableau];
  for (let i = t.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [t[i], t[j]] = [t[j], t[i]];
  }
  return t;
}

function idAleatoire() {
  return Math.random().toString(36).slice(2, 8);
}

function nettoyer(texte) {
  return String(texte ?? '').replace(/\s+/g, ' ').trim();
}

export function emojiAvatar(id) {
  return AVATARS.find((a) => a.id === id)?.emoji ?? '❔';
}

export function joueurParId(etat, id) {
  return etat.joueurs.find((j) => j.id === id);
}

// Classement avec égalités (1, 1, 3...).
export function classement(joueurs) {
  const tries = [...joueurs].sort((a, b) => b.score - a.score);
  let rang = 0;
  let precedent = null;
  return tries.map((j, i) => {
    if (j.score !== precedent) {
      rang = i + 1;
      precedent = j.score;
    }
    return { ...j, rang };
  });
}

function rangsParId(etat) {
  const rangs = {};
  for (const j of classement(etat.joueurs)) rangs[j.id] = j.rang;
  return rangs;
}

// Ordre d'affichage des 3 affirmations. En mode « inconnue », la cachée passe en dernier.
export function ordreAffichage(carte, mode) {
  const indices = [0, 1, 2];
  if (mode !== 'inconnue' || carte.indexCachee === null) return indices;
  return [...indices.filter((i) => i !== carte.indexCachee), carte.indexCachee];
}

// Événement Éclipse : cache une partie des mots, qui se dévoilent avec le temps.
export function masquerTexte(texte, ordre, fraction) {
  const mots = texte.split(' ');
  const nb = Math.min(mots.length, Math.ceil(mots.length * fraction));
  const visibles = new Set(ordre.slice(0, nb));
  return mots
    .map((mot, i) => (visibles.has(i) ? mot : '▮'.repeat(Math.min(Math.max(mot.length, 2), 8))))
    .join(' ');
}

// ---------- État initial ----------

export function nouvelEtat() {
  return {
    version: VERSION_ETAT,
    phase: 'lobby', // lobby | ecriture | evenement | vote | revelation | final
    demo: false,
    joueurs: [],
    reglages: { mode: 'classique', evenements: true, minuteur: 30 },
    cartes: {}, // idJoueur -> { affirmations, indexFausse, indexCachee }
    ecriture: { ordre: [], rang: 0, passage: true },
    ordre: [], // ordre de passage des cartes (une carte par manche)
    manche: null,
    resultat: null,
    etapeRevelation: 0,
    dernierEvenement: null,
  };
}

// ---------- Salon ----------

function creerJoueur(nom, avatar) {
  return {
    id: idAleatoire(),
    nom,
    avatar,
    score: 0,
    joker: true,
    serie: 0,
    stats: { fausseTrouvee: 0, auteurDemasque: 0, trompes: 0, meilleureSerie: 0 },
  };
}

function reinitialiserJoueurs(etat) {
  for (const j of etat.joueurs) {
    j.score = 0;
    j.joker = true;
    j.serie = 0;
    j.stats = { fausseTrouvee: 0, auteurDemasque: 0, trompes: 0, meilleureSerie: 0 };
  }
}

// Renvoie '' si tout va bien, sinon le message d'erreur à afficher.
export function ajouterJoueur(etat, nom, avatar) {
  nom = nettoyer(nom);
  if (!nom) return 'Écris un pseudo.';
  if (nom.length > 14) return 'Pseudo trop long (14 caractères maximum).';
  if (etat.joueurs.length >= MAX_JOUEURS) return `Maximum ${MAX_JOUEURS} joueurs.`;
  if (etat.joueurs.some((j) => j.nom.toLowerCase() === nom.toLowerCase())) return 'Ce pseudo est déjà pris.';
  if (!AVATARS.some((a) => a.id === avatar)) return 'Choisis un avatar.';
  if (etat.joueurs.some((j) => j.avatar === avatar)) return 'Cet avatar est déjà pris.';
  etat.joueurs.push(creerJoueur(nom, avatar));
  return '';
}

export function restaurerJoueurs(etat, liste) {
  etat.joueurs = [];
  for (const j of Array.isArray(liste) ? liste : []) {
    if (etat.joueurs.length >= MAX_JOUEURS) break;
    ajouterJoueur(etat, j?.nom, j?.avatar);
  }
}

export function retirerJoueur(etat, id) {
  etat.joueurs = etat.joueurs.filter((j) => j.id !== id);
}

export function changerReglage(etat, cle, valeur) {
  if (cle === 'mode' && MODES[valeur]) etat.reglages.mode = valeur;
  if (cle === 'evenements') etat.reglages.evenements = Boolean(valeur);
  if (cle === 'minuteur' && [0, 20, 30, 45].includes(Number(valeur))) etat.reglages.minuteur = Number(valeur);
}

// ---------- Écriture des cartes ----------

export function demarrerEcriture(etat) {
  if (etat.joueurs.length < MIN_JOUEURS) return `Il faut au moins ${MIN_JOUEURS} joueurs.`;
  reinitialiserJoueurs(etat);
  etat.cartes = {};
  etat.manche = null;
  etat.resultat = null;
  etat.etapeRevelation = 0;
  etat.dernierEvenement = null;
  etat.ecriture = { ordre: etat.joueurs.map((j) => j.id), rang: 0, passage: true };
  etat.phase = 'ecriture';
  return '';
}

export function joueurQuiEcrit(etat) {
  return joueurParId(etat, etat.ecriture.ordre[etat.ecriture.rang]);
}

// Enregistre la carte du joueur dont c'est le tour d'écrire.
export function soumettreCarte(etat, textes, indexFausse, indexCachee) {
  const e = etat.ecriture;
  const idJoueur = e.ordre[e.rang];
  const propres = (textes || []).map(nettoyer);
  if (propres.length !== 3 || propres.some((t) => t.length < 3)) {
    return 'Écris les trois affirmations (3 caractères minimum chacune).';
  }
  if (new Set(propres.map((t) => t.toLowerCase())).size < 3) return 'Les trois affirmations doivent être différentes.';
  if (![0, 1, 2].includes(indexFausse)) return 'Indique laquelle est fausse.';
  const modeInconnue = etat.reglages.mode === 'inconnue';
  if (modeInconnue && ![0, 1, 2].includes(indexCachee)) return 'Choisis l’affirmation à cacher.';

  // On mélange l'ordre pour que la fausse ne soit pas toujours à la même place.
  const ordre = melanger([0, 1, 2]);
  etat.cartes[idJoueur] = {
    affirmations: ordre.map((i) => ({ texte: propres[i], fausse: i === indexFausse })),
    indexFausse: ordre.indexOf(indexFausse),
    indexCachee: modeInconnue ? ordre.indexOf(indexCachee) : null,
  };

  e.rang += 1;
  if (e.rang >= e.ordre.length) lancerPartie(etat);
  else e.passage = true;
  return '';
}

export function confirmerPassage(etat) {
  if (etat.phase === 'ecriture') etat.ecriture.passage = false;
  if (etat.phase === 'vote') etat.manche.passage = false;
}

// ---------- Manches ----------

function lancerPartie(etat) {
  etat.ordre = melanger(etat.joueurs.map((j) => j.id));
  demarrerManche(etat, 0);
}

function choisirEvenement(etat, index, auteurId) {
  if (!etat.reglages.evenements || index === 0) return null;
  const derniere = index === etat.ordre.length - 1;
  if (!derniere && Math.random() > 0.3) return null; // ~30 % des manches, et toujours la dernière

  const scores = etat.joueurs.map((j) => j.score);
  const max = Math.max(...scores);
  const min = Math.min(...scores);
  const options = [];

  const autres = etat.joueurs.filter((j) => j.id !== auteurId);
  if (autres.length >= 2) options.push({ type: 'sosie', sosieId: melanger(autres)[0].id });
  options.push({ type: 'eclipse' });
  if (max > min) {
    const chefs = etat.joueurs.filter((j) => j.score === max && j.id !== auteurId);
    if (chefs.length) {
      const corbeau = melanger(chefs)[0];
      const plumes = etat.joueurs.filter((j) => j.score === min && j.id !== corbeau.id).map((j) => j.id);
      options.push({ type: 'corbeau', corbeauId: corbeau.id, plumes });
    }
  }
  // On évite de répéter deux fois de suite le même événement.
  let possibles = options.filter((o) => o.type !== etat.dernierEvenement);
  if (!possibles.length) possibles = options;
  return melanger(possibles)[0];
}

export function demarrerManche(etat, index) {
  const auteurId = etat.ordre[index];
  const evenement = choisirEvenement(etat, index, auteurId);
  const carte = etat.cartes[auteurId];

  let votants = melanger(etat.joueurs.filter((j) => j.id !== auteurId).map((j) => j.id));
  if (evenement?.type === 'corbeau') {
    votants = [evenement.corbeauId, ...votants.filter((id) => id !== evenement.corbeauId)];
  }
  const eclipse = evenement?.type === 'eclipse';

  etat.manche = {
    index,
    auteurId,
    evenement,
    votants,
    rangVote: 0,
    passage: true,
    votes: [],
    jokerEnCours: null,
    minuteur: eclipse ? etat.reglages.minuteur || 25 : etat.reglages.minuteur,
    ordresEclipse: eclipse
      ? carte.affirmations.map((a) => melanger([...Array(a.texte.split(' ').length).keys()]))
      : null,
  };
  etat.resultat = null;
  etat.etapeRevelation = 0;
  if (evenement) etat.dernierEvenement = evenement.type;
  etat.phase = evenement ? 'evenement' : 'vote';
}

export function commencerVote(etat) {
  etat.phase = 'vote';
  etat.manche.passage = true;
}

export function votantCourant(etat) {
  const m = etat.manche;
  return m ? joueurParId(etat, m.votants[m.rangVote]) : undefined;
}

// Joker : écarte une mauvaise réponse (jamais la vraie fausse).
export function utiliserJoker(etat) {
  const m = etat.manche;
  const votant = votantCourant(etat);
  if (!votant || !votant.joker || m.jokerEnCours !== null) return null;
  const carte = etat.cartes[m.auteurId];
  const candidats = [0, 1, 2].filter((i) => i !== carte.indexFausse);
  m.jokerEnCours = melanger(candidats)[0];
  return m.jokerEnCours;
}

export function soumettreVote(etat, { choixFausse = null, choixAuteur = null, fractionTemps = 0 } = {}) {
  const m = etat.manche;
  const votant = votantCourant(etat);
  if (!votant) return;

  const jokerUtilise = m.jokerEnCours !== null;
  if (jokerUtilise) votant.joker = false;

  // On ne garde que des choix valides.
  let fausse = [0, 1, 2].includes(choixFausse) ? choixFausse : null;
  if (fausse !== null && fausse === m.jokerEnCours) fausse = null;
  const auteur =
    choixAuteur !== votant.id && etat.joueurs.some((j) => j.id === choixAuteur) ? choixAuteur : null;

  m.votes.push({
    votantId: votant.id,
    choixFausse: fausse,
    choixAuteur: auteur,
    jokerUtilise,
    fractionTemps: Math.min(1, Math.max(0, Number(fractionTemps) || 0)),
  });
  m.jokerEnCours = null;
  m.rangVote += 1;

  if (m.rangVote >= m.votants.length) {
    calculerResultat(etat);
    etat.phase = 'revelation';
    etat.etapeRevelation = 0;
  } else {
    m.passage = true;
  }
}

function calculerResultat(etat) {
  const m = etat.manche;
  const n = etat.joueurs.length;
  const carte = etat.cartes[m.auteurId];
  const finale = m.index === etat.ordre.length - 1;
  const multManche = finale ? BAREME.multiplicateurMancheFinale : 1;
  const eclipse = m.evenement?.type === 'eclipse';
  const rangsAvant = rangsParId(etat);

  const details = {};
  const etiquettes = {};
  for (const j of etat.joueurs) {
    details[j.id] = [];
    etiquettes[j.id] = [];
  }
  const parAffirmation = [[], [], []];
  const sansReponse = [];
  let trompes = 0;

  for (const v of m.votes) {
    const votant = joueurParId(etat, v.votantId);
    const fausseTrouvee = v.choixFausse === carte.indexFausse;
    const auteurDemasque = v.choixAuteur === m.auteurId;

    if (v.choixFausse === null) sansReponse.push(v.votantId);
    else parAffirmation[v.choixFausse].push(v.votantId);
    if (!fausseTrouvee) trompes += 1;

    const vitesse = eclipse ? 1 + v.fractionTemps : 1;
    const lignes = detailDuVote({
      fausseTrouvee,
      auteurDemasque,
      nbJoueurs: n,
      jokerUtilise: v.jokerUtilise,
      multiplicateur: multManche * vitesse,
    });
    for (const l of lignes) details[v.votantId].push({ libelle: LIBELLES[l.cle], points: l.points });
    if (eclipse) etiquettes[v.votantId].push(`⚡ vitesse ×${vitesse.toFixed(1)}`);
    if (v.jokerUtilise) etiquettes[v.votantId].push('🃏 joker');

    // Série de mensonges trouvés d'affilée.
    if (fausseTrouvee) {
      votant.serie += 1;
      const bonus = Math.round(bonusDeSerie(votant.serie) * multManche);
      if (bonus > 0) details[v.votantId].push({ libelle: `Série de ${votant.serie} 🔥`, points: bonus });
    } else {
      votant.serie = 0;
    }
    votant.stats.meilleureSerie = Math.max(votant.stats.meilleureSerie, votant.serie);
    if (fausseTrouvee) votant.stats.fausseTrouvee += 1;
    if (auteurDemasque) votant.stats.auteurDemasque += 1;
  }

  // Points de l'auteur.
  const auteur = joueurParId(etat, m.auteurId);
  auteur.stats.trompes += trompes;
  if (trompes > 0) {
    details[auteur.id].push({
      libelle: `${trompes} joueur${trompes > 1 ? 's' : ''} trompé${trompes > 1 ? 's' : ''}`,
      points: pointsDeLAuteur({ nbJoueursTrompes: trompes, multiplicateur: multManche }),
    });
  }

  // Événement Sosie.
  let sosie = null;
  if (m.evenement?.type === 'sosie') {
    const convaincus = m.votes.filter((v) => v.choixAuteur === m.evenement.sosieId).length;
    sosie = { id: m.evenement.sosieId, convaincus };
    if (convaincus > 0) {
      details[sosie.id].push({
        libelle: `Sosie : ${convaincus} joueur${convaincus > 1 ? 's' : ''} convaincu${convaincus > 1 ? 's' : ''}`,
        points: Math.round(convaincus * BAREME.sosieTrompe * multManche),
      });
    } else {
      details[m.auteurId].push({
        libelle: 'Personne n’a cru le sosie',
        points: Math.round(BAREME.sosieRate * multManche),
      });
    }
  }

  // Événement Corbeau : les plumes pour les derniers.
  const plumes = m.evenement?.type === 'corbeau' ? m.evenement.plumes : [];
  for (const id of plumes) {
    details[id].push({ libelle: 'Plume 🪶', points: Math.round(BAREME.plume * multManche) });
  }

  // On applique les points.
  const deltas = {};
  for (const j of etat.joueurs) {
    deltas[j.id] = details[j.id].reduce((s, l) => s + l.points, 0);
    j.score += deltas[j.id];
  }
  const rangsApres = rangsParId(etat);
  const mouvements = {};
  for (const j of etat.joueurs) mouvements[j.id] = rangsAvant[j.id] - rangsApres[j.id];

  etat.resultat = { deltas, details, etiquettes, parAffirmation, sansReponse, trompes, finale, eclipse, sosie, plumes, mouvements };
}

export function avancerRevelation(etat) {
  if (etat.etapeRevelation < 3) etat.etapeRevelation += 1;
}

export function mancheSuivante(etat) {
  if (etat.manche.index + 1 < etat.ordre.length) demarrerManche(etat, etat.manche.index + 1);
  else etat.phase = 'final';
}

// ---------- Fin de partie ----------

export function distinctions(etat) {
  const definitions = [
    { cle: 'detective', emoji: '🎯', titre: 'Détective', detail: 'a trouvé le plus de mensonges', stat: 'fausseTrouvee', min: 1 },
    { cle: 'lynx', emoji: '🕵️', titre: 'Œil de lynx', detail: 'a démasqué le plus d’auteurs', stat: 'auteurDemasque', min: 1 },
    { cle: 'bluff', emoji: '🎭', titre: 'Maître du bluff', detail: 'a trompé le plus de joueurs', stat: 'trompes', min: 1 },
    { cle: 'serie', emoji: '🔥', titre: 'En feu', detail: 'a enchaîné la plus longue série', stat: 'meilleureSerie', min: 2 },
  ];
  const resultat = [];
  for (const d of definitions) {
    const valeur = Math.max(...etat.joueurs.map((j) => j.stats[d.stat]));
    if (valeur < d.min) continue;
    resultat.push({ ...d, valeur, joueurs: etat.joueurs.filter((j) => j.stats[d.stat] === valeur) });
  }
  return resultat;
}

export function rejouer(etat) {
  if (etat.demo) chargerDemo(etat);
  else demarrerEcriture(etat);
}

export function nouvellePartie(etat) {
  const etaitDemo = etat.demo;
  reinitialiserJoueurs(etat);
  etat.phase = 'lobby';
  etat.demo = false;
  etat.cartes = {};
  etat.ordre = [];
  etat.manche = null;
  etat.resultat = null;
  etat.etapeRevelation = 0;
  etat.dernierEvenement = null;
  if (etaitDemo) etat.joueurs = [];
}

// Partie de test : 4 joueurs et leurs cartes sont déjà prêts.
export function chargerDemo(etat) {
  if (!etat.demo) {
    etat.joueurs = [];
    for (const j of DEMO_JOUEURS) ajouterJoueur(etat, j.nom, j.avatar);
  }
  etat.demo = true;
  reinitialiserJoueurs(etat);
  etat.cartes = {};
  etat.dernierEvenement = null;
  const modeInconnue = etat.reglages.mode === 'inconnue';
  etat.joueurs.forEach((j, i) => {
    const textes = DEMO_CARTES[i % DEMO_CARTES.length];
    const ordre = melanger([0, 1, 2]);
    etat.cartes[j.id] = {
      affirmations: ordre.map((k) => ({ texte: textes[k], fausse: k === 0 })),
      indexFausse: ordre.indexOf(0),
      indexCachee: modeInconnue ? Math.floor(Math.random() * 3) : null,
    };
  });
  lancerPartie(etat);
}
