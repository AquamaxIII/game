// src/game/audio.js
// Musique de fond et effets sonores, fabriqués en direct avec le navigateur (aucun fichier audio).
// Le son ne peut démarrer qu'après un premier toucher de l'écran : c'est une règle des navigateurs.

import { writable } from 'svelte/store';

const CLE_MUSIQUE = 'deux-verites:musique';
const CLE_EFFETS = 'deux-verites:effets';

function lire(cle, defaut) {
  try {
    const v = localStorage.getItem(cle);
    return v === null ? defaut : v === '1';
  } catch {
    return defaut;
  }
}

function ecrire(cle, valeur) {
  try {
    localStorage.setItem(cle, valeur ? '1' : '0');
  } catch {
    // tant pis
  }
}

let musique = lire(CLE_MUSIQUE, true);
let effets = lire(CLE_EFFETS, true);
export const musiqueActive = writable(musique);
export const effetsActifs = writable(effets);

let ctx = null;
let sortieMusique = null;
let sortieEffets = null;
let bruit = null;
let ambiance = 'calme';
let horloge = null;
let prochaine = 0;
let pas = 0;

const VOLUME_MUSIQUE = 0.16;

// Trois ambiances : calme (salon, écriture, révélation), vote (plus rapide, avec batterie) et final.
const AMBIANCES = {
  calme: { tempo: 98, arpege: 0.05, basse: 0.11, batterie: false },
  vote: { tempo: 124, arpege: 0.055, basse: 0.12, batterie: true },
  final: { tempo: 116, arpege: 0.06, basse: 0.12, batterie: true },
};
// Do, La mineur, Fa, Sol : la grille la plus joyeuse du monde.
const ACCORDS = [
  [60, 64, 67],
  [57, 60, 64],
  [57, 60, 65],
  [59, 62, 67],
];
const BASSES = [48, 45, 53, 55];
const ORDRE_ARPEGE = [0, 1, 2, 1, 2, 1, 0, 2];
const PENTATONIQUE = [84, 86, 88, 91, 93];

const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

function contexte() {
  if (ctx) return ctx;
  const AC = typeof window !== 'undefined' ? window.AudioContext || window.webkitAudioContext : null;
  if (!AC) return null;
  try {
    ctx = new AC();
  } catch {
    return null;
  }
  sortieMusique = ctx.createGain();
  sortieMusique.gain.value = 0;
  sortieMusique.connect(ctx.destination);
  sortieEffets = ctx.createGain();
  sortieEffets.gain.value = 0.5;
  sortieEffets.connect(ctx.destination);
  const longueur = Math.floor(ctx.sampleRate * 0.5);
  bruit = ctx.createBuffer(1, longueur, ctx.sampleRate);
  const donnees = bruit.getChannelData(0);
  for (let i = 0; i < longueur; i++) donnees[i] = Math.random() * 2 - 1;
  return ctx;
}

// ---------- Briques sonores ----------

function note(frequence, t, duree, type, volume, sortie) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(frequence, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(volume, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
  o.connect(g);
  g.connect(sortie);
  o.start(t);
  o.stop(t + duree + 0.05);
}

function glisse(de, vers, t, duree, type, volume, sortie) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(de, t);
  o.frequency.exponentialRampToValueAtTime(vers, t + duree);
  g.gain.setValueAtTime(volume, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
  o.connect(g);
  g.connect(sortie);
  o.start(t);
  o.stop(t + duree + 0.05);
}

function souffle(t, duree, volume, frequenceMin, sortie) {
  const s = ctx.createBufferSource();
  s.buffer = bruit;
  const f = ctx.createBiquadFilter();
  f.type = 'highpass';
  f.frequency.value = frequenceMin;
  const g = ctx.createGain();
  g.gain.setValueAtTime(volume, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
  s.connect(f);
  f.connect(g);
  g.connect(sortie);
  s.start(t);
  s.stop(t + duree + 0.02);
}

// ---------- La musique ----------

function jouerPas(p, t) {
  const a = AMBIANCES[ambiance] ?? AMBIANCES.calme;
  const mesure = Math.floor(p / 16) % 4;
  const k = p % 16;
  const accord = ACCORDS[mesure];

  if (k % 2 === 0) {
    const i = ORDRE_ARPEGE[(k / 2) % 8];
    note(midi(accord[i] + 12), t, 0.3, 'triangle', a.arpege, sortieMusique);
  }
  if (k === 0 || k === 6 || k === 8 || k === 14) {
    const octave = k === 6 || k === 14 ? 12 : 0;
    note(midi(BASSES[mesure] + octave), t, 0.24, 'triangle', a.basse, sortieMusique);
  }
  // Une petite étincelle aiguë à la fin de chaque cycle de 4 mesures.
  if (mesure === 3 && (k === 10 || k === 12 || k === 14)) {
    const n = PENTATONIQUE[(p + k) % PENTATONIQUE.length];
    note(midi(n), t, 0.35, 'sine', 0.04, sortieMusique);
  }
  if (a.batterie) {
    if (k === 0 || k === 8) glisse(140, 45, t, 0.14, 'sine', 0.3, sortieMusique);
    if (k % 4 === 2) souffle(t, 0.05, 0.05, 7000, sortieMusique);
  }
}

function ordonnanceur() {
  if (!ctx || !musique) return;
  const tempo = (AMBIANCES[ambiance] ?? AMBIANCES.calme).tempo;
  while (prochaine < ctx.currentTime + 0.3) {
    jouerPas(pas, Math.max(prochaine, ctx.currentTime));
    prochaine += 60 / tempo / 4;
    pas = (pas + 1) % 64;
  }
}

function appliquerMusique() {
  if (!ctx) return;
  const t = ctx.currentTime;
  sortieMusique.gain.cancelScheduledValues(t);
  sortieMusique.gain.setValueAtTime(sortieMusique.gain.value, t);
  if (musique) {
    sortieMusique.gain.linearRampToValueAtTime(VOLUME_MUSIQUE, t + 0.8);
    if (!horloge) {
      prochaine = ctx.currentTime + 0.1;
      horloge = setInterval(ordonnanceur, 60);
    }
  } else {
    sortieMusique.gain.linearRampToValueAtTime(0, t + 0.4);
    clearInterval(horloge);
    horloge = null;
  }
}

// ---------- API ----------

// À appeler lors d'un toucher de l'écran (obligatoire pour que le son démarre).
export function demarrerAudio() {
  const c = contexte();
  if (!c) return;
  if (c.state === 'suspended') c.resume();
  appliquerMusique();
}

export function basculerMusique() {
  musique = !musique;
  ecrire(CLE_MUSIQUE, musique);
  musiqueActive.set(musique);
  demarrerAudio();
}

export function basculerEffets() {
  effets = !effets;
  ecrire(CLE_EFFETS, effets);
  effetsActifs.set(effets);
  demarrerAudio();
}

export function definirAmbiance(nom) {
  if (nom === ambiance) return;
  ambiance = nom;
  if (nom === 'final') pas = 0;
}

export function vibrer(ms = 25) {
  try {
    if (effets && typeof navigator !== 'undefined') navigator.vibrate?.(ms);
  } catch {
    // pas de vibreur
  }
}

export function jouerEffet(nom) {
  if (!effets || !ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime + 0.01;
  const s = sortieEffets;
  switch (nom) {
    case 'clic':
      note(880, t, 0.06, 'square', 0.08, s);
      break;
    case 'valide':
      note(660, t, 0.1, 'triangle', 0.25, s);
      note(990, t + 0.09, 0.16, 'triangle', 0.25, s);
      break;
    case 'tic':
      note(1100, t, 0.05, 'square', 0.06, s);
      break;
    case 'tampon':
      glisse(160, 50, t, 0.25, 'sine', 0.7, s);
      souffle(t, 0.12, 0.25, 1500, s);
      break;
    case 'evenement':
      glisse(220, 880, t, 0.45, 'sawtooth', 0.1, s);
      note(1320, t + 0.42, 0.25, 'triangle', 0.2, s);
      break;
    case 'pop':
      glisse(500, 900, t, 0.08, 'sine', 0.2, s);
      break;
    case 'fanfare':
      [60, 64, 67, 72, 67, 72].forEach((n, i) => note(midi(n), t + i * 0.13, i === 5 ? 0.7 : 0.18, 'triangle', 0.22, s));
      [72, 76, 79, 84].forEach((n, i) => note(midi(n), t + 0.78 + i * 0.01, 0.9, 'sine', 0.08, s));
      break;
  }
}
