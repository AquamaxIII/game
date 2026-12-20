# Deux vérités, un mensonge (version en ligne)

Jeu de société à jouer dans le navigateur, **chacun sur son téléphone, à distance**.
Chacun écrit 3 affirmations (2 vraies, 1 fausse). À chaque manche, une carte anonyme apparaît :
tout le monde vote en même temps pour trouver le mensonge et démasquer l'auteur.

On rejoint un salon avec un **code à 4 lettres**, un **lien** ou un **QR code**.

## Mettre le jeu en ligne (gratuit, sans rien installer sur ton ordinateur)

Le site ET le serveur de jeu sont hébergés par Cloudflare (offre gratuite). GitHub sert de relais.

1. Envoie tout ce dossier sur un dépôt GitHub (le dépôt peut être public ou privé).
2. Crée un compte gratuit sur https://dash.cloudflare.com.
3. Dans Cloudflare : **Workers & Pages > Create > Import a repository** (ou « Connect to Git »),
   autorise GitHub et choisis ton dépôt.
4. Réglages à vérifier :
   - **Nom du projet : `deux-verites`** (le même que la ligne `name` de `wrangler.jsonc`)
   - **Build command** : `npm run build`
   - **Deploy command** : `npx wrangler deploy`
5. Clique sur **Save and Deploy**. Au bout d'une à deux minutes, Cloudflare affiche l'adresse du jeu,
   de la forme `https://deux-verites.TON-SOUS-DOMAINE.workers.dev`.

À chaque modification envoyée sur GitHub, le jeu se met à jour tout seul.

### Variante : en ligne de commande

```bash
npm install
npx wrangler login      # ouvre le navigateur pour te connecter à Cloudflare
npm run deploy
```

## Tester chez toi (facultatif)

Il faut Node.js 20.19+ ou 22.12+.

```bash
npm install
npm run local           # construit le site et lance le tout sur http://localhost:8787
```

- Plusieurs onglets du même navigateur = plusieurs joueurs (chaque onglet a sa propre session).
- Pour jouer avec ton téléphone sur le même Wi-Fi, ouvre `http://ADRESSE-DE-TON-ORDINATEUR:8787`.
- Pas assez de monde ? L'hôte peut ajouter des **joueurs fictifs** dans le salon.
- `npm run essai` simule plusieurs centaines de parties sans réseau, pour vérifier les règles.

## Organisation du projet

```
index.html                 page d'entrée
wrangler.jsonc             configuration Cloudflare (site + salons)
serveur/
  index.js                 le serveur : connexions WebSocket, un « salon » = un Durable Object
  salon.js                 les règles d'un salon (phases, minuteurs, points, ce que chaque joueur a le droit de voir)
src/
  App.svelte               choisit l'écran à afficher selon la phase de la partie
  config.js                adresse du serveur (vide = même adresse que le site)
  app.css                  tout le style
  components/              un fichier par écran : Accueil, Salon, Ecriture, Evenement, Vote, Revelation, Final...
  game/
    commun.js              constantes et outils partagés (avatars, durées, codes...)
    scoring.js             le barème : tous les chiffres se règlent ici
    reseau.js              connexion WebSocket côté téléphone, reconnexion automatique
    audio.js               musique de fond et effets sonores (fabriqués en direct, aucun fichier audio)
    essai.js               simulation de parties sans réseau
```

## Comment ça marche

- Le **serveur décide de tout** : il connaît les mensonges et les auteurs, mais n'envoie à chaque joueur
  que ce qu'il a le droit de savoir (rien avant la révélation).
- Les minuteurs sont gérés par le serveur : écriture 120 s, vote réglable, révélation automatique.
- Un téléphone qui se déconnecte (écran verrouillé, réseau coupé) se reconnecte tout seul et garde sa
  place 15 secondes avant d'être considéré comme absent. Onglet fermé ? On revient avec le même code
  et le même pseudo pour reprendre sa place.
- Si tout le monde se déconnecte, la partie se met en pause. Un salon inactif pendant 3 heures est supprimé.
- Un hôte qui part est remplacé par un autre joueur.

## Limites de l'offre gratuite

Cloudflare limite le nombre de requêtes par jour sur l'offre gratuite (les messages WebSocket sont
comptés avec un gros rabais). C'est largement suffisant pour des soirées entre amis. Vérifie les
chiffres à jour dans la documentation « Durable Objects pricing » de Cloudflare.
