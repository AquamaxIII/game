// serveur/salon.js
// La logique d'UN salon de jeu : joueurs, phases, minuteurs, points.
// Aucun réseau ici : on reçoit l'état du salon, un message, l'heure, et on modifie l'état.
// Le fichier serveur/index.js s'occupe de brancher tout ça sur les WebSockets.
//
// Principe de sécurité : le serveur connaît TOUT (les mensonges, les auteurs),
// mais n'envoie à chaque joueur que ce qu'il a le droit de savoir (fonction vuePour).

import {
  MIN_JOUEURS,
  MAX_JOUEURS,
  AVATARS,
  MODES,
  DUREES,
  REGLAGES_DEFAUT,
  REACTIONS,
  NOMS_BOTS,
  CARTES_BOTS,
  PLAIDOIRIES_BOTS,
  melanger,
  nettoyer,
  ordreAffichage,
  classement,
} from '../src/game/commun.js';
import { BAREME, detailDuVote, pointsDeLAuteur, bonusDeSerie } from '../src/game/scoring.js';

export { REACTIONS };

const LIBELLES = {
  fausse: 'Mensonge trouvé',
  fausseJoker: 'Mensonge trouvé (joker)',
  auteur: 'Auteur démasqué',
  combo: 'Combo',
};

// ---------- Petits outils ----------

const statsVides = () => ({ fausseTrouvee: 0, auteurDemasque: 0, trompes: 0, meilleureSerie: 0 });
const joueurParId = (etat, id) => etat.joueurs.find((j) => j.id === id);
const participants = (etat) => etat.joueurs.filter((j) => !j.spectateur);
const humainsConnectes = (etat) => etat.joueurs.filter((j) => !j.bot && j.connecte);
const indexValide = (v) => (v === 0 || v === 1 || v === 2 ? v : null);
const entre01 = (x) => Math.min(1, Math.max(0, x));

// Un joueur dont le téléphone se déconnecte (écran verrouillé, réseau coupé...) garde sa place
// pendant ce délai (en ms) avant d'être considéré comme absent.
const GRACE = 15000;
const attendu = (j, maintenant) => j.connecte || (j.horsLigneDepuis != null && maintenant - j.horsLigneDepuis < GRACE);
// Heure à laquelle le premier joueur hors ligne de la liste sera considéré comme absent (null s'ils sont tous en ligne).
const finDeGrace = (liste) => {
  const heures = liste.filter((j) => !j.connecte && j.horsLigneDepuis != null).map((j) => j.horsLigneDepuis + GRACE);
  return heures.length ? Math.min(...heures) : null;
};

function hoteValide(etat) {
  const h = joueurParId(etat, etat.hoteId);
  return Boolean(h && !h.bot && h.connecte);
}

function transfererHote(etat) {
  const suivant = humainsConnectes(etat)[0];
  if (suivant) etat.hoteId = suivant.id;
}

function creerJoueur(etat, { nom, avatar, bot = false }) {
  let id;
  do {
    id = Math.random().toString(36).slice(2, 8);
  } while (joueurParId(etat, id));
  return {
    id,
    jeton: bot ? null : crypto.randomUUID(), // secret : sert à se reconnecter, jamais envoyé aux autres
    nom,
    avatar,
    bot,
    connecte: true,
    horsLigneDepuis: null,
    spectateur: false,
    score: 0,
    joker: true,
    serie: 0,
    stats: statsVides(),
  };
}

function reinitialiserJoueurs(etat) {
  for (const j of etat.joueurs) {
    j.score = 0;
    j.joker = true;
    j.serie = 0;
    j.stats = statsVides();
    j.spectateur = false;
  }
}

// Renvoie '' si tout va bien, sinon le message d'erreur à afficher.
function verifierProfil(etat, nom, avatar) {
  nom = nettoyer(nom);
  if (!nom) return 'Écris un pseudo.';
  if (nom.length > 14) return 'Pseudo trop long (14 caractères maximum).';
  if (etat.joueurs.length >= MAX_JOUEURS) return `Le salon est plein (${MAX_JOUEURS} joueurs).`;
  if (etat.joueurs.some((j) => j.nom.toLowerCase() === nom.toLowerCase())) return 'Ce pseudo est déjà pris dans ce salon.';
  if (!AVATARS.some((a) => a.id === avatar)) return 'Choisis un avatar.';
  if (etat.joueurs.some((j) => j.avatar === avatar)) return 'Cet avatar est déjà pris dans ce salon.';
  return '';
}

// ---------- Création, arrivées et départs ----------

export function nouveauSalon(code, maintenant) {
  return {
    version: 1,
    code,
    cree: maintenant,
    derniereActivite: maintenant,
    phase: 'attente', // attente | ecriture | evenement | vote | revelation | final
    hoteId: null,
    joueurs: [],
    reglages: { ...REGLAGES_DEFAUT },
    cartes: {}, // idJoueur -> { affirmations, indexFausse, indexCachee }
    ordre: [], // ordre de passage des cartes (une carte par manche)
    manche: null,
    resultat: null,
    etapeRevelation: 0,
    echeance: null, // heure (ms) de la prochaine étape automatique
    verifierA: null, // heure (ms) où revérifier si un joueur hors ligne est devenu « absent »
    dernierEvenement: null,
    message: '',
  };
}

// Un joueur arrive, ou revient avec son jeton secret.
export function rejoindre(etat, { jeton, nom, avatar }, maintenant) {
  etat.derniereActivite = maintenant;

  if (jeton) {
    const j = etat.joueurs.find((x) => !x.bot && x.jeton === jeton);
    if (j) {
      j.connecte = true;
      j.horsLigneDepuis = null;
      if (!hoteValide(etat)) etat.hoteId = j.id;
      // Si le jeu était en pause faute de joueurs connectés, on relance le minuteur.
      if (etat.echeance !== null && etat.echeance < maintenant) etat.echeance = maintenant + 10000;
      return { joueur: j };
    }
  }
  // Onglet fermé, jeton perdu : on peut reprendre sa place hors ligne en redonnant le même pseudo.
  const pseudo = nettoyer(nom).toLowerCase();
  const absent = pseudo ? etat.joueurs.find((x) => !x.bot && !x.connecte && x.nom.toLowerCase() === pseudo) : null;
  if (absent) {
    absent.connecte = true;
    absent.horsLigneDepuis = null;
    absent.jeton = crypto.randomUUID();
    if (!hoteValide(etat)) etat.hoteId = absent.id;
    if (etat.echeance !== null && etat.echeance < maintenant) etat.echeance = maintenant + 10000;
    return { joueur: absent };
  }
  if (etat.phase !== 'attente') return { erreur: 'commence', message: 'La partie a déjà commencé.' };
  const probleme = verifierProfil(etat, nom, avatar);
  if (probleme) return { erreur: 'profil', message: probleme };

  const j = creerJoueur(etat, { nom: nettoyer(nom), avatar });
  etat.joueurs.push(j);
  if (!hoteValide(etat)) etat.hoteId = j.id;
  return { joueur: j };
}

export function deconnecter(etat, id, maintenant) {
  const j = joueurParId(etat, id);
  if (!j || j.bot) return;
  j.connecte = false;
  j.horsLigneDepuis = maintenant;
  if (etat.hoteId === id) transfererHote(etat);
  reevaluer(etat, maintenant);
}

function retirerJoueur(etat, id) {
  etat.joueurs = etat.joueurs.filter((j) => j.id !== id);
  if (etat.hoteId === id) transfererHote(etat);
}

// Après un changement (départ, retour...), on regarde si la phase peut avancer.
function reevaluer(etat, maintenant) {
  if (humainsConnectes(etat).length === 0) return; // tout le monde est parti : on met en pause
  if (etat.phase === 'ecriture') verifierFinEcriture(etat, maintenant);
  else if (etat.phase === 'vote') verifierFinVote(etat, maintenant);
}

// ---------- Écriture des cartes ----------

function enregistrerCarte(etat, joueur, textes, indexFausse, indexCachee) {
  const propres = (Array.isArray(textes) ? textes : []).slice(0, 3).map((t) => nettoyer(t).slice(0, 110));
  if (propres.length !== 3 || propres.some((t) => t.length < 3)) {
    return 'Écris les trois affirmations (3 caractères minimum chacune).';
  }
  if (new Set(propres.map((t) => t.toLowerCase())).size < 3) return 'Les trois affirmations doivent être différentes.';
  if (indexValide(indexFausse) === null) return 'Indique laquelle est fausse.';
  const modeInconnue = etat.reglages.mode === 'inconnue';
  if (modeInconnue && indexValide(indexCachee) === null) return 'Choisis l’affirmation à cacher.';

  // On mélange l'ordre pour que la fausse ne soit pas toujours à la même place.
  const ordre = melanger([0, 1, 2]);
  etat.cartes[joueur.id] = {
    affirmations: ordre.map((i) => ({ texte: propres[i], fausse: i === indexFausse })),
    indexFausse: ordre.indexOf(indexFausse),
    indexCachee: modeInconnue ? ordre.indexOf(indexCachee) : null,
  };
  return '';
}

function demarrerEcriture(etat, maintenant) {
  etat.joueurs = etat.joueurs.filter((j) => j.bot || j.connecte); // les absents sont retirés
  reinitialiserJoueurs(etat);
  etat.phase = 'ecriture';
  etat.cartes = {};
  etat.ordre = [];
  etat.manche = null;
  etat.resultat = null;
  etat.etapeRevelation = 0;
  etat.dernierEvenement = null;
  etat.message = '';
  etat.echeance = maintenant + DUREES.ecriture * 1000;

  // Les joueurs fictifs écrivent tout de suite.
  const paquet = melanger(CARTES_BOTS);
  const modeInconnue = etat.reglages.mode === 'inconnue';
  etat.joueurs
    .filter((j) => j.bot)
    .forEach((bot, i) => {
      enregistrerCarte(etat, bot, paquet[i % paquet.length], 0, modeInconnue ? Math.floor(Math.random() * 3) : null);
    });
  verifierFinEcriture(etat, maintenant);
}

function verifierFinEcriture(etat, maintenant) {
  if (etat.phase !== 'ecriture') return;
  if (humainsConnectes(etat).length === 0) return; // personne : la partie attend leur retour
  const enRetard = etat.joueurs.filter((j) => !j.bot && !etat.cartes[j.id] && attendu(j, maintenant));
  etat.verifierA = finDeGrace(enRetard);
  if (enRetard.length === 0) finEcriture(etat, maintenant);
}

function finEcriture(etat, maintenant) {
  for (const j of etat.joueurs) j.spectateur = !etat.cartes[j.id]; // pas de carte = spectateur
  const equipe = participants(etat);
  if (equipe.length < MIN_JOUEURS) {
    retourAttente(etat, 'Pas assez de cartes écrites : la partie est annulée.');
    return;
  }
  etat.ordre = melanger(equipe.map((j) => j.id));
  demarrerManche(etat, 0, maintenant);
}

function retourAttente(etat, message = '') {
  etat.phase = 'attente';
  etat.cartes = {};
  etat.ordre = [];
  etat.manche = null;
  etat.resultat = null;
  etat.etapeRevelation = 0;
  etat.echeance = null;
  etat.message = message;
  reinitialiserJoueurs(etat);
}

// ---------- Les manches ----------

function choisirEvenement(etat, index, auteurId) {
  if (!etat.reglages.evenements || index === 0) return null;
  const derniere = index === etat.ordre.length - 1;
  if (!derniere && Math.random() > 0.3) return null; // environ 30 % des manches, et toujours la dernière

  const equipe = participants(etat);
  const scores = equipe.map((j) => j.score);
  const max = Math.max(...scores);
  const min = Math.min(...scores);
  const options = [];

  const autres = equipe.filter((j) => j.id !== auteurId);
  if (autres.length >= 2) options.push({ type: 'sosie', sosieId: melanger(autres)[0].id });
  options.push({ type: 'eclipse' });
  if (max > min) {
    const chefs = equipe.filter((j) => j.score === max && j.id !== auteurId);
    if (chefs.length) {
      const corbeau = melanger(chefs)[0];
      const plumes = equipe.filter((j) => j.score === min && j.id !== corbeau.id).map((j) => j.id);
      options.push({ type: 'corbeau', corbeauId: corbeau.id, plumes });
    }
  }
  // On évite de répéter deux fois de suite le même événement.
  let possibles = options.filter((o) => o.type !== etat.dernierEvenement);
  if (!possibles.length) possibles = options;
  return melanger(possibles)[0];
}

function demarrerManche(etat, index, maintenant) {
  const auteurId = etat.ordre[index];
  const evenement = choisirEvenement(etat, index, auteurId);
  const carte = etat.cartes[auteurId];
  const eclipse = evenement?.type === 'eclipse';

  etat.manche = {
    index,
    auteurId,
    evenement,
    votants: participants(etat)
      .filter((j) => j.id !== auteurId)
      .map((j) => j.id),
    votes: [],
    jokers: {}, // idJoueur -> index de l'affirmation écartée par son joker
    plaidoirie: null,
    debutVote: null,
    duree: 0,
    ordresEclipse: eclipse ? carte.affirmations.map((a) => melanger([...Array(a.texte.split(' ').length).keys()])) : null,
  };
  etat.resultat = null;
  etat.etapeRevelation = 0;
  if (evenement) etat.dernierEvenement = evenement.type;

  if (!evenement) {
    commencerVote(etat, maintenant);
    return;
  }
  etat.phase = 'evenement';
  if (evenement.type === 'sosie') {
    const sosie = joueurParId(etat, evenement.sosieId);
    if (sosie.bot) {
      etat.manche.plaidoirie = melanger(PLAIDOIRIES_BOTS)[0];
      commencerVote(etat, maintenant);
      return;
    }
    etat.echeance = maintenant + DUREES.plaidoirie * 1000;
  } else {
    etat.echeance = maintenant + DUREES.evenement * 1000;
  }
}

function commencerVote(etat, maintenant) {
  const m = etat.manche;
  const eclipse = m.evenement?.type === 'eclipse';
  m.duree = eclipse ? etat.reglages.minuteur || 25 : etat.reglages.minuteur;
  m.debutVote = maintenant;
  etat.phase = 'vote';
  etat.echeance = m.duree ? maintenant + m.duree * 1000 : null;

  // Les joueurs fictifs votent au hasard.
  const equipe = participants(etat);
  for (const id of m.votants) {
    const bot = joueurParId(etat, id);
    if (!bot?.bot) continue;
    const cibles = equipe.filter((j) => j.id !== bot.id);
    enregistrerVote(etat, bot, Math.floor(Math.random() * 3), melanger(cibles)[0].id, maintenant, 0.3 + Math.random() * 0.5);
  }
  verifierFinVote(etat, maintenant);
}

function enregistrerVote(etat, votant, choixFausse, choixAuteur, maintenant, fractionImposee = null) {
  const m = etat.manche;
  const jokerUtilise = m.jokers[votant.id] !== undefined;
  let fausse = indexValide(choixFausse);
  if (fausse !== null && fausse === m.jokers[votant.id]) fausse = null; // on ne peut pas voter pour une réponse écartée
  const auteur =
    typeof choixAuteur === 'string' && choixAuteur !== votant.id && participants(etat).some((j) => j.id === choixAuteur)
      ? choixAuteur
      : null;
  // Le temps restant est mesuré par le serveur (pour l'Éclipse), pas par le téléphone du joueur.
  const fractionTemps =
    fractionImposee ?? (m.duree && etat.echeance ? entre01((etat.echeance - maintenant) / (m.duree * 1000)) : 0);
  m.votes.push({ votantId: votant.id, choixFausse: fausse, choixAuteur: auteur, jokerUtilise, fractionTemps });
}

function verifierFinVote(etat, maintenant) {
  if (etat.phase !== 'vote') return;
  if (humainsConnectes(etat).length === 0) return; // personne : la partie attend leur retour
  const m = etat.manche;
  const enRetard = m.votants
    .map((id) => joueurParId(etat, id))
    .filter((j) => j && !m.votes.some((v) => v.votantId === j.id) && attendu(j, maintenant));
  etat.verifierA = finDeGrace(enRetard);
  if (enRetard.length === 0) finVote(etat, maintenant);
}

function finVote(etat, maintenant) {
  const m = etat.manche;
  // Les joueurs connectés qui n'ont pas répondu à temps comptent comme « sans réponse ».
  for (const id of m.votants) {
    const j = joueurParId(etat, id);
    if (j && j.connecte && !m.votes.some((v) => v.votantId === id)) enregistrerVote(etat, j, null, null, maintenant, 0);
  }
  calculerResultat(etat);
  etat.phase = 'revelation';
  etat.etapeRevelation = 0;
  etat.echeance = maintenant + DUREES.revelation[0] * 1000;
}

function rangsAvec(etat, deltas) {
  const liste = participants(etat).map((j) => ({ id: j.id, score: j.score + (deltas?.[j.id] ?? 0) }));
  const rangs = {};
  for (const j of classement(liste)) rangs[j.id] = j.rang;
  return rangs;
}

// Calcule les points de la manche. Ils sont affichés (et ajoutés aux scores) à l'étape 3 de la révélation.
function calculerResultat(etat) {
  const m = etat.manche;
  const equipe = participants(etat);
  const n = equipe.length;
  const carte = etat.cartes[m.auteurId];
  const finale = m.index === etat.ordre.length - 1;
  const multManche = finale ? BAREME.multiplicateurMancheFinale : 1;
  const eclipse = m.evenement?.type === 'eclipse';

  const details = {};
  const etiquettes = {};
  for (const j of equipe) {
    details[j.id] = [];
    etiquettes[j.id] = [];
  }
  const parAffirmation = [[], [], []];
  const sansReponse = [];
  const demasqueurs = [];
  let trompes = 0;

  for (const v of m.votes) {
    const votant = joueurParId(etat, v.votantId);
    const fausseTrouvee = v.choixFausse === carte.indexFausse;
    const auteurDemasque = v.choixAuteur === m.auteurId;

    if (v.choixFausse === null) sansReponse.push(v.votantId);
    else parAffirmation[v.choixFausse].push(v.votantId);
    if (auteurDemasque) demasqueurs.push(v.votantId);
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
      votant.stats.fausseTrouvee += 1;
    } else {
      votant.serie = 0;
    }
    votant.stats.meilleureSerie = Math.max(votant.stats.meilleureSerie, votant.serie);
    if (auteurDemasque) votant.stats.auteurDemasque += 1;
  }

  // Points de l'auteur : un bon bluff rapporte.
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
      details[m.auteurId].push({ libelle: 'Personne n’a cru le sosie', points: Math.round(BAREME.sosieRate * multManche) });
    }
  }

  // Événement Corbeau : une plume pour les derniers du classement.
  const plumes = m.evenement?.type === 'corbeau' ? m.evenement.plumes : [];
  for (const id of plumes) {
    if (details[id]) details[id].push({ libelle: 'Plume 🪶', points: Math.round(BAREME.plume * multManche) });
  }

  const deltas = {};
  for (const j of equipe) deltas[j.id] = details[j.id].reduce((s, l) => s + l.points, 0);

  const avant = rangsAvec(etat, null);
  const apres = rangsAvec(etat, deltas);
  const mouvements = {};
  for (const j of equipe) mouvements[j.id] = avant[j.id] - apres[j.id];

  etat.resultat = { deltas, details, etiquettes, parAffirmation, sansReponse, demasqueurs, trompes, finale, eclipse, sosie, plumes, mouvements };
}

function appliquerResultat(etat) {
  for (const j of participants(etat)) j.score += etat.resultat.deltas[j.id] ?? 0;
}

function avancerRevelation(etat, maintenant) {
  if (etat.phase !== 'revelation') return;
  if (etat.etapeRevelation < 3) {
    etat.etapeRevelation += 1;
    if (etat.etapeRevelation === 3) appliquerResultat(etat);
    etat.echeance = maintenant + DUREES.revelation[etat.etapeRevelation] * 1000;
  } else {
    mancheSuivante(etat, maintenant);
  }
}

function mancheSuivante(etat, maintenant) {
  const index = etat.manche.index + 1;
  if (index < etat.ordre.length) {
    demarrerManche(etat, index, maintenant);
  } else {
    etat.phase = 'final';
    etat.echeance = null;
    etat.manche = null;
    etat.resultat = null;
  }
}

// ---------- Messages des joueurs ----------

const PAS_HOTE = 'Seul l’hôte peut faire ça.';

// Renvoie '' si tout va bien, sinon un message d'erreur pour le joueur.
export function traiter(etat, idJoueur, msg, maintenant) {
  const joueur = joueurParId(etat, idJoueur);
  if (!joueur) return 'Joueur inconnu.';
  etat.derniereActivite = maintenant;
  const estHote = etat.hoteId === idJoueur;

  switch (msg.t) {
    case 'reglage': {
      if (!estHote || etat.phase !== 'attente') return PAS_HOTE;
      if (msg.cle === 'mode' && MODES[msg.valeur]) etat.reglages.mode = msg.valeur;
      else if (msg.cle === 'evenements') etat.reglages.evenements = Boolean(msg.valeur);
      else if (msg.cle === 'minuteur' && [0, 20, 30, 45].includes(Number(msg.valeur))) etat.reglages.minuteur = Number(msg.valeur);
      return '';
    }

    case 'ajouterBot': {
      if (!estHote || etat.phase !== 'attente') return PAS_HOTE;
      if (etat.joueurs.length >= MAX_JOUEURS) return `Le salon est plein (${MAX_JOUEURS} joueurs).`;
      const nomsPris = new Set(etat.joueurs.map((j) => j.nom));
      const nom = NOMS_BOTS.find((n) => !nomsPris.has(n)) ?? `Bot${etat.joueurs.length}`;
      const avatarsPris = new Set(etat.joueurs.map((j) => j.avatar));
      const avatar = ['robot', 'alien', ...AVATARS.map((a) => a.id)].find((a) => !avatarsPris.has(a));
      etat.joueurs.push(creerJoueur(etat, { nom, avatar, bot: true }));
      return '';
    }

    case 'retirer': {
      if (!estHote || etat.phase !== 'attente') return PAS_HOTE;
      if (msg.id === idJoueur) return 'Tu ne peux pas te retirer toi-même.';
      retirerJoueur(etat, msg.id);
      return '';
    }

    case 'demarrer': {
      if (!estHote || etat.phase !== 'attente') return PAS_HOTE;
      const presents = etat.joueurs.filter((j) => j.bot || j.connecte).length;
      if (presents < MIN_JOUEURS) return `Il faut au moins ${MIN_JOUEURS} joueurs (tu peux ajouter des joueurs fictifs).`;
      demarrerEcriture(etat, maintenant);
      return '';
    }

    case 'carte': {
      if (etat.phase !== 'ecriture') return 'Ce n’est plus le moment d’écrire.';
      const erreur = enregistrerCarte(etat, joueur, msg.textes, msg.indexFausse, msg.indexCachee);
      if (!erreur) verifierFinEcriture(etat, maintenant);
      return erreur;
    }

    case 'plaidoirie': {
      const ev = etat.manche?.evenement;
      if (etat.phase !== 'evenement' || ev?.type !== 'sosie' || ev.sosieId !== idJoueur) return '';
      etat.manche.plaidoirie = nettoyer(msg.texte).slice(0, 100) || null;
      commencerVote(etat, maintenant);
      return '';
    }

    case 'joker': {
      const m = etat.manche;
      if (etat.phase !== 'vote' || !m.votants.includes(idJoueur)) return '';
      if (!joueur.joker || m.jokers[idJoueur] !== undefined || m.votes.some((v) => v.votantId === idJoueur)) return '';
      const carte = etat.cartes[m.auteurId];
      m.jokers[idJoueur] = melanger([0, 1, 2].filter((i) => i !== carte.indexFausse))[0];
      joueur.joker = false;
      return '';
    }

    case 'vote': {
      const m = etat.manche;
      if (etat.phase !== 'vote' || !m.votants.includes(idJoueur)) return '';
      if (m.votes.some((v) => v.votantId === idJoueur)) return ''; // déjà voté
      enregistrerVote(etat, joueur, msg.choixFausse, msg.choixAuteur, maintenant);
      verifierFinVote(etat, maintenant);
      return '';
    }

    case 'suivant': {
      if (!estHote) return PAS_HOTE;
      if (etat.phase === 'ecriture') finEcriture(etat, maintenant);
      else if (etat.phase === 'evenement') commencerVote(etat, maintenant);
      else if (etat.phase === 'vote') finVote(etat, maintenant);
      else if (etat.phase === 'revelation') avancerRevelation(etat, maintenant);
      return '';
    }

    case 'rejouer': {
      if (!estHote || etat.phase !== 'final') return PAS_HOTE;
      etat.joueurs = etat.joueurs.filter((j) => j.bot || j.connecte);
      if (etat.joueurs.length >= MIN_JOUEURS) demarrerEcriture(etat, maintenant);
      else retourAttente(etat, 'Pas assez de joueurs pour relancer : retour au salon.');
      return '';
    }

    case 'salon': {
      if (!estHote || etat.phase !== 'final') return PAS_HOTE;
      etat.joueurs = etat.joueurs.filter((j) => j.bot || j.connecte);
      retourAttente(etat, '');
      return '';
    }

    case 'quitter': {
      if (etat.phase === 'attente') retirerJoueur(etat, idJoueur);
      else deconnecter(etat, idJoueur, maintenant);
      return '';
    }

    default:
      return '';
  }
}

// ---------- Minuteurs ----------

export function reveil(etat, maintenant) {
  if (maintenant >= etat.derniereActivite + DUREES.expiration * 1000) return 'expire';
  if (humainsConnectes(etat).length === 0) return 'ok'; // personne : le jeu attend
  // Un joueur hors ligne depuis trop longtemps n'est plus attendu.
  if (etat.verifierA !== null && maintenant >= etat.verifierA) {
    etat.verifierA = null;
    reevaluer(etat, maintenant);
  }
  if (etat.echeance === null || maintenant < etat.echeance) return 'ok';

  if (etat.phase === 'ecriture') finEcriture(etat, maintenant);
  else if (etat.phase === 'evenement') commencerVote(etat, maintenant);
  else if (etat.phase === 'vote') finVote(etat, maintenant);
  else if (etat.phase === 'revelation') avancerRevelation(etat, maintenant);
  else etat.echeance = null;
  return 'ok';
}

// Prochaine heure (ms) à laquelle il faut se réveiller.
export function prochaineEcheance(etat) {
  const expiration = etat.derniereActivite + DUREES.expiration * 1000;
  if (humainsConnectes(etat).length === 0) return expiration;
  const heures = [expiration];
  if (etat.echeance !== null) heures.push(etat.echeance);
  if (etat.verifierA !== null) heures.push(etat.verifierA);
  return Math.min(...heures);
}

// ---------- Ce que chaque joueur a le droit de voir ----------

function vueManche(etat, idJoueur) {
  const m = etat.manche;
  if (!m) return null;
  const carte = etat.cartes[m.auteurId];
  const mode = etat.reglages.mode;
  const etape = etat.phase === 'revelation' ? etat.etapeRevelation : -1;
  const estAuteur = idJoueur === m.auteurId;
  const toutVoir = estAuteur || etape >= 1; // l'auteur connaît sa carte ; les autres la découvrent à l'étape 1

  const monVote = m.votes.find((v) => v.votantId === idJoueur) ?? null;
  const moi = joueurParId(etat, idJoueur);
  const ev = m.evenement;
  const voteCorbeau = ev?.type === 'corbeau' ? m.votes.find((v) => v.votantId === ev.corbeauId) : null;

  const vue = {
    index: m.index,
    total: etat.ordre.length,
    finale: m.index === etat.ordre.length - 1,
    estAuteur,
    estVotant: m.votants.includes(idJoueur),
    evenement: ev ? { ...ev } : null,
    plaidoirie: m.plaidoirie,
    affirmations: carte.affirmations.map((a, i) => {
      const cachee = mode === 'inconnue' && i === carte.indexCachee;
      return { texte: cachee && !toutVoir ? null : a.texte, cachee };
    }),
    ordre: ordreAffichage(carte.indexCachee, mode),
    ordresEclipse: m.ordresEclipse,
    indexFausse: toutVoir ? carte.indexFausse : null,
    auteurId: estAuteur || etape >= 2 ? m.auteurId : null,
    votantsTotal: m.votants.length,
    nbVotes: m.votes.length,
    // Joueurs connectés qui n'ont pas encore répondu (le compteur affiché à côté du minuteur).
    restants: m.votants.filter((id) => joueurParId(etat, id)?.connecte && !m.votes.some((v) => v.votantId === id)).length,
    aVote: Boolean(monVote),
    monVote: monVote ? { choixFausse: monVote.choixFausse, choixAuteur: monVote.choixAuteur } : null,
    jokerElimine: m.jokers[idJoueur] ?? null,
    jokerDispo:
      etat.phase === 'vote' && m.votants.includes(idJoueur) && !monVote && Boolean(moi?.joker) && m.jokers[idJoueur] === undefined,
    debutVote: m.debutVote,
    dureeVote: m.duree,
    corbeauVote: voteCorbeau ? { choixFausse: voteCorbeau.choixFausse, choixAuteur: voteCorbeau.choixAuteur } : null,
    resultat: null,
  };

  if (etat.phase === 'revelation' && etat.resultat) {
    const r = etat.resultat;
    vue.resultat = { finale: r.finale, eclipse: r.eclipse };
    if (etape >= 1) {
      vue.resultat.parAffirmation = r.parAffirmation;
      vue.resultat.sansReponse = r.sansReponse;
    }
    if (etape >= 2) {
      vue.resultat.demasqueurs = r.demasqueurs;
      vue.resultat.sosie = r.sosie;
    }
    if (etape >= 3) {
      vue.resultat.deltas = r.deltas;
      vue.resultat.details = r.details;
      vue.resultat.etiquettes = r.etiquettes;
      vue.resultat.mouvements = r.mouvements;
      vue.resultat.plumes = r.plumes;
    }
  }
  return vue;
}

export function vuePour(etat, idJoueur, maintenant) {
  const enFinal = etat.phase === 'final';
  return {
    code: etat.code,
    phase: etat.phase,
    moi: idJoueur,
    hoteId: etat.hoteId,
    reglages: etat.reglages,
    message: etat.message,
    serveurMs: maintenant,
    echeance: etat.echeance,
    etapeRevelation: etat.etapeRevelation,
    joueurs: etat.joueurs.map((j) => ({
      id: j.id,
      nom: j.nom,
      avatar: j.avatar,
      score: j.score,
      connecte: j.connecte,
      bot: j.bot,
      spectateur: j.spectateur,
      aCarte: Boolean(etat.cartes[j.id]),
      stats: enFinal ? j.stats : undefined,
    })),
    manche: etat.phase === 'attente' || etat.phase === 'ecriture' || enFinal ? null : vueManche(etat, idJoueur),
  };
}
