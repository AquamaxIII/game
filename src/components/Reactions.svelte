<script>
  // Barre de réactions : les emojis s'envolent sur l'écran de TOUS les joueurs.
  import { REACTIONS } from '../game/commun.js';
  import { reagir } from '../game/reseau.js';
</script>

<div class="reactions" aria-label="Réactions">
  {#each REACTIONS as emoji}
    <button class="reaction" on:click={() => reagir(emoji)} aria-label={`Réagir ${emoji}`}>{emoji}</button>
  {/each}
</div>
