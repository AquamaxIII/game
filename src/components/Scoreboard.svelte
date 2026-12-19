<script>
  // Classement : une ligne par joueur, avec les points gagnés pendant la manche si on les fournit.
  import { emojiAvatar } from '../game/engine.js';

  export let liste = [];
  export let deltas = null;
  export let mouvements = null;

  function medaille(rang) {
    return rang === 1 ? '🥇' : rang === 2 ? '🥈' : rang === 3 ? '🥉' : String(rang);
  }
</script>

<ol class="classement">
  {#each liste as j (j.id)}
    <li class="ligne-classement" class:premier={j.rang === 1}>
      <span class="rang">{medaille(j.rang)}</span>
      <span class="av" aria-hidden="true">{emojiAvatar(j.avatar)}</span>
      <span class="pseudo">{j.nom}</span>
      {#if mouvements && mouvements[j.id]}
        <span class="mouvement" class:monte={mouvements[j.id] > 0} class:descend={mouvements[j.id] < 0}>
          {mouvements[j.id] > 0 ? '▲' : '▼'}{Math.abs(mouvements[j.id])}
        </span>
      {/if}
      {#if deltas && deltas[j.id] > 0}<span class="delta">+{deltas[j.id]}</span>{/if}
      <span class="score">{j.score}</span>
    </li>
  {/each}
</ol>
