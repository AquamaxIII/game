<script>
  // Écran « passe le téléphone » : cache les infos privées entre deux joueurs.
  import { emojiAvatar } from '../game/engine.js';

  export let joueur;
  export let titre = 'Passe le téléphone à';
  export let consigne = '';
  export let bouton = 'C’est moi, je commence';
  export let surConfirmer;
</script>

<section class="ecran passage">
  <h2 class="titre-ecran">{titre}</h2>
  <div class="gros-avatar" aria-hidden="true">{emojiAvatar(joueur?.avatar)}</div>
  <p class="nom-geant">{joueur?.nom}</p>
  {#if consigne}<p class="consigne">{consigne}</p>{/if}
  <button class="bouton bouton-principal bouton-large" on:click={surConfirmer}>{bouton}</button>
</section>
