// src/game/commun.js
// Ce qui est partagé entre le serveur (serveur/) et l'interface (src/) :
// constantes, outils et petites fonctions sans aucun affichage.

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

export const REACTIONS = ['😂', '😱', '🤯', '👏', '🔥', '🤥'];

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

// Durées, en secondes.
export const DUREES = {
  ecriture: 120,
  evenement: 5,
  plaidoirie: 20,
  revelation: [3, 5, 5, 10], // une durée par étape de la révélation
  expiration: 3 * 3600, // un salon sans activité pendant 3 h est supprimé
};

export const REGLAGES_DEFAUT = { mode: 'classique', evenements: true, minuteur: 30 };

// ---------- Joueurs fictifs (pour jouer à moins de monde, ou pour tester) ----------

export const NOMS_BOTS = ['Bip', 'Boop', 'Zébulon', 'Pixel', 'Gadget', 'Turbo', 'Nono', 'Ziggy'];

// Chaque carte : la PREMIÈRE affirmation est le mensonge.
export const CARTES_BOTS = [
  ['J’ai gagné un concours de pâtisserie à 12 ans.', 'J’ai déjà dormi dans un igloo.', 'Je parle trois langues couramment.'],
  ['J’ai serré la main d’un président.', 'Je n’ai jamais mangé de fromage.', 'J’ai sauté en parachute.'],
  ['J’ai fait de la figuration dans un film.', 'J’ai peur des pigeons.', 'J’ai déjà traversé une rivière à la nage tout habillé.'],
  ['Je sais jongler avec cinq balles.', 'J’ai visité plus de vingt pays.', 'J’ai gardé mon premier doudou.'],
  ['J’ai déjà été piqué par une méduse.', 'Je suis né un 29 février.', 'J’ai un tatouage caché.'],
  ['J’ai fini un marathon.', 'Je ne sais pas siffler.', 'J’ai déjà raté un avion à cause d’une sieste.'],
  ['J’ai adopté un animal trouvé dans la rue.', 'J’ai chanté devant plus de cent personnes.', 'Je n’ai jamais pris le train.'],
  ['J’ai cassé un os en faisant du vélo.', 'J’ai déjà mangé des insectes.', 'Je suis allergique au chocolat.'],
  ['J’ai rencontré un chanteur célèbre dans un ascenseur.', 'Je lis un livre par semaine.', 'J’ai gagné un lot à une tombola.'],
  ['J’ai fait du camping dans la neige.', 'J’ai appris à nager à 20 ans.', 'J’ai déjà conduit un tracteur.'],
  ['J’ai vécu dans trois pays différents.', 'Je collectionne les capsules.', 'J’ai déjà oublié mon propre anniversaire.'],
  ['J’ai fait une randonnée de plus de 30 km en un jour.', 'Je cuisine un excellent flan.', 'J’ai déjà participé à un jeu télévisé.'],
];

export const PLAIDOIRIES_BOTS = [
  'Cette carte, c’est tout moi. Regardez mes yeux.',
  'Je n’ai jamais menti de ma vie, sauf une fois, et c’était celle-ci.',
  'Évidemment que c’est ma carte, qui d’autre oserait ?',
  'Je jure sur mon avatar que c’est la mienne.',
];

// ---------- Petits outils ----------

export function melanger(tableau) {
  const t = [...tableau];
  for (let i = t.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [t[i], t[j]] = [t[j], t[i]];
  }
  return t;
}

export function nettoyer(texte) {
  return String(texte ?? '').replace(/\s+/g, ' ').trim();
}

export function emojiAvatar(id) {
  return AVATARS.find((a) => a.id === id)?.emoji ?? '❔';
}

// Codes de salon : 4 lettres, sans I, L, O (faciles à confondre).
const LETTRES_CODE = 'ABCDEFGHJKMNPQRSTUVWXYZ';

export function genererCode() {
  let code = '';
  for (let i = 0; i < 4; i++) code += LETTRES_CODE[Math.floor(Math.random() * LETTRES_CODE.length)];
  return code;
}

export function codeValide(code) {
  return /^[A-Z]{4}$/.test(code);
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

// Ordre d'affichage des 3 affirmations. En mode « inconnue », la cachée passe en dernier.
export function ordreAffichage(indexCachee, mode) {
  const indices = [0, 1, 2];
  if (mode !== 'inconnue' || indexCachee === null || indexCachee === undefined) return indices;
  return [...indices.filter((i) => i !== indexCachee), indexCachee];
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

// Distinctions de fin de partie, à partir des statistiques des joueurs.
export function distinctions(joueurs) {
  const definitions = [
    { cle: 'detective', emoji: '🎯', titre: 'Détective', detail: 'a trouvé le plus de mensonges', stat: 'fausseTrouvee', min: 1 },
    { cle: 'lynx', emoji: '🕵️', titre: 'Œil de lynx', detail: 'a démasqué le plus d’auteurs', stat: 'auteurDemasque', min: 1 },
    { cle: 'bluff', emoji: '🎭', titre: 'Maître du bluff', detail: 'a trompé le plus de joueurs', stat: 'trompes', min: 1 },
    { cle: 'serie', emoji: '🔥', titre: 'En feu', detail: 'a enchaîné la plus longue série', stat: 'meilleureSerie', min: 2 },
  ];
  const resultat = [];
  for (const d of definitions) {
    const valeur = Math.max(...joueurs.map((j) => j.stats?.[d.stat] ?? 0));
    if (valeur < d.min) continue;
    resultat.push({ ...d, valeur, joueurs: joueurs.filter((j) => (j.stats?.[d.stat] ?? 0) === valeur) });
  }
  return resultat;
}
