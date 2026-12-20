// src/config.js
// Adresse du serveur de jeu.
//
// Laisse vide '' si le site et le serveur sont au même endroit
// (c'est le cas normal quand tout est publié chez Cloudflare).
//
// Exemple si tu gardes ton site ailleurs (GitHub Pages par exemple) :
//   export const SERVEUR = 'deux-verites.ton-compte.workers.dev';
export const SERVEUR = import.meta.env?.VITE_SERVEUR || '';
