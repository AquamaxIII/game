// serveur/index.js
// Le serveur du jeu, hébergé gratuitement chez Cloudflare.
//
// - Le "Worker" (tout en bas) reçoit les connexions sur /ws/ABCD et les envoie au bon salon.
// - Chaque salon est un "Durable Object" : une petite boîte qui garde l'état d'UN salon
//   et parle en direct (WebSocket) avec les téléphones des joueurs.
// - La logique du jeu elle-même est dans salon.js.

import { DurableObject } from 'cloudflare:workers';
import { codeValide } from '../src/game/commun.js';
import { nouveauSalon, rejoindre, deconnecter, traiter, reveil, prochaineEcheance, vuePour, REACTIONS } from './salon.js';

const TAILLE_MAX_MESSAGE = 4000;

function envoyer(ws, objet) {
  try {
    ws.send(JSON.stringify(objet));
  } catch {
    // connexion déjà fermée : on ignore
  }
}

export class Salon extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.etat = null;
    this.dernierMessage = new Map(); // anti-spam : fenêtre d'une seconde par connexion, en mémoire
    // L'état est relu depuis le stockage quand le salon "se réveille".
    ctx.blockConcurrencyWhile(async () => {
      this.etat = (await ctx.storage.get('etat')) ?? null;
    });
    // Les "ping" des téléphones reçoivent un "pong" sans réveiller le salon.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  async fetch(request) {
    const [client, serveur] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(serveur);
    serveur.serializeAttachment({ id: null, conn: crypto.randomUUID(), code: new URL(request.url).pathname.split('/').pop() });
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, message) {
    if (typeof message !== 'string' || message.length > TAILLE_MAX_MESSAGE) return;
    let msg;
    try {
      msg = JSON.parse(message);
    } catch {
      return;
    }
    if (!msg || typeof msg.t !== 'string') return;

    const att = ws.deserializeAttachment() ?? {};
    const maintenant = Date.now();

    // Anti-spam : pas plus de 30 messages par seconde et par connexion.
    let fenetre = this.dernierMessage.get(att.conn);
    if (!fenetre || maintenant - fenetre.debut > 1000) {
      fenetre = { debut: maintenant, n: 0 };
      this.dernierMessage.set(att.conn, fenetre);
    }
    fenetre.n += 1;
    if (fenetre.n > 30) return;

    try {
      if (msg.t === 'rejoindre') return await this.surRejoindre(ws, att, msg, maintenant);
      if (!att.id || !this.etat) return;

      if (msg.t === 'reaction') {
        if (!REACTIONS.includes(msg.emoji)) return;
        this.diffuserBrut({ t: 'reaction', de: att.id, emoji: msg.emoji });
        return;
      }

      const erreur = traiter(this.etat, att.id, msg, maintenant);
      if (erreur) envoyer(ws, { t: 'info', message: erreur });
      if (msg.t === 'quitter') {
        // Départ volontaire : cette connexion n'est plus celle d'un joueur (pas de message « retiré »).
        ws.serializeAttachment({ ...att, id: null });
        await this.apresChangement(maintenant);
        ws.close(1000, 'quitter');
        return;
      }
      await this.apresChangement(maintenant);
    } catch (e) {
      console.error('Erreur salon', e?.stack ?? e);
      envoyer(ws, { t: 'info', message: 'Petit souci côté serveur. Réessaie.' });
    }
  }

  async surRejoindre(ws, att, msg, maintenant) {
    const code = att.code;
    if (!codeValide(code)) return this.refuser(ws, 'introuvable', 'Code de salon invalide.');

    let nouveau = false;
    if (msg.creer) {
      if (this.etat) return this.refuser(ws, 'pris', 'Ce code est déjà utilisé.');
      this.etat = nouveauSalon(code, maintenant);
      nouveau = true;
    } else if (!this.etat) {
      return this.refuser(ws, 'introuvable', 'Salon introuvable. Vérifie le code.');
    }

    const res = rejoindre(this.etat, { jeton: msg.jeton, nom: msg.nom, avatar: msg.avatar }, maintenant);
    if (res.erreur) {
      if (nouveau) this.etat = null; // création ratée : on n'enregistre rien
      return this.refuser(ws, res.erreur, res.message);
    }

    const joueur = res.joueur;
    // Si le même joueur était déjà connecté ailleurs (autre onglet), l'ancienne connexion est fermée.
    for (const autre of this.ctx.getWebSockets()) {
      const a = autre.deserializeAttachment();
      if (autre !== ws && a?.id === joueur.id) autre.close(4000, 'remplacé');
    }
    ws.serializeAttachment({ ...att, id: joueur.id });
    envoyer(ws, { t: 'bienvenue', id: joueur.id, jeton: joueur.jeton, code });
    await this.apresChangement(maintenant);
  }

  refuser(ws, code, message) {
    envoyer(ws, { t: 'erreur', code, message });
    ws.close(1000, code);
  }

  async webSocketClose(ws, code, raison) {
    try {
      ws.close(code, raison);
    } catch {
      // déjà fermé
    }
    await this.surDeconnexion(ws);
  }

  async webSocketError(ws) {
    await this.surDeconnexion(ws);
  }

  async surDeconnexion(ws) {
    const att = ws.deserializeAttachment();
    if (att) this.dernierMessage.delete(att.conn);
    if (!att?.id || !this.etat) return;
    // Si le joueur s'est reconnecté sur une autre connexion, il reste en ligne.
    const encoreLa = this.ctx.getWebSockets().some((w) => {
      if (w === ws) return false;
      const a = w.deserializeAttachment();
      return a?.id === att.id && a?.conn !== att.conn;
    });
    if (encoreLa) return;
    deconnecter(this.etat, att.id, Date.now());
    await this.apresChangement(Date.now());
  }

  // Le réveil automatique : passage d'une étape à l'autre quand un minuteur arrive à zéro.
  async alarm() {
    if (!this.etat) return;
    try {
      const maintenant = Date.now();
      if (reveil(this.etat, maintenant) === 'expire') {
        for (const ws of this.ctx.getWebSockets()) ws.close(1000, 'expiré');
        this.etat = null;
        await this.ctx.storage.deleteAll();
        return;
      }
      await this.apresChangement(maintenant);
    } catch (e) {
      console.error('Erreur alarme', e?.stack ?? e);
    }
  }

  async apresChangement() {
    if (!this.etat) return;
    // Un joueur retiré du salon par l'hôte est prévenu, puis déconnecté.
    for (const ws of this.ctx.getWebSockets()) {
      const att = ws.deserializeAttachment();
      if (att?.id && !this.etat.joueurs.some((j) => j.id === att.id)) {
        envoyer(ws, { t: 'erreur', code: 'retire', message: 'Tu as été retiré du salon.' });
        ws.close(1000, 'retiré');
      }
    }
    await this.ctx.storage.put('etat', this.etat);
    await this.ctx.storage.setAlarm(prochaineEcheance(this.etat));
    this.diffuserEtat();
  }

  // Chaque joueur reçoit SA vue : jamais les mensonges ni les auteurs avant la révélation.
  diffuserEtat() {
    const maintenant = Date.now();
    for (const ws of this.ctx.getWebSockets()) {
      const att = ws.deserializeAttachment();
      if (att?.id) envoyer(ws, { t: 'etat', vue: vuePour(this.etat, att.id, maintenant) });
    }
  }

  diffuserBrut(objet) {
    for (const ws of this.ctx.getWebSockets()) {
      if (ws.deserializeAttachment()?.id) envoyer(ws, objet);
    }
  }
}

// Le "Worker" : il aiguille chaque connexion vers le bon salon.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const m = url.pathname.match(/^\/ws\/([A-Z]{4})$/);
    if (m) {
      if (request.headers.get('Upgrade') !== 'websocket') return new Response('WebSocket attendu', { status: 426 });
      return env.SALON.get(env.SALON.idFromName(m[1])).fetch(request);
    }
    return new Response('Introuvable', { status: 404 });
  },
};
