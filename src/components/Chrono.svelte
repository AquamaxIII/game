<script>
  // Minuteur + nombre de joueurs qui n'ont pas encore répondu, côte à côte.
  import { horloge } from '../game/reseau.js';
  import { jouerEffet } from '../game/audio.js';

  export let echeance = null; // heure du serveur (ms) où le temps est écoulé
  export let duree = 0; // durée totale en secondes (pour la barre)
  export let restants = null; // joueurs qui n'ont pas encore répondu (null = on n'affiche pas)
  export let singulier = 'n’a pas encore répondu';
  export let pluriel = 'n’ont pas encore répondu';
  export let tout = 'Tout le monde a répondu';

  $: reste = echeance ? Math.max(0, (echeance - $horloge) / 1000) : null;
  $: pourcent = reste !== null && duree ? Math.min(100, (reste / duree) * 100) : 0;

  // Un « tic » à chaque seconde pendant les 5 dernières secondes.
  let derniere = null;
  $: if (reste !== null) {
    const s = Math.ceil(reste);
    if (s !== derniere) {
      derniere = s;
      if (s > 0 && s <= 5) jouerEffet('tic');
    }
  }
</script>

<div class="chrono-ligne">
  {#if reste !== null}
    <span class="chrono" class:urgent={reste < 6}>⏱ {Math.ceil(reste)} s</span>
  {:else}
    <span class="chrono sans-limite" title="Sans limite de temps">⏱ ∞</span>
  {/if}
  {#if restants !== null}
    <span class="attente" class:fini={restants === 0} aria-live="polite">
      {#if restants === 0}✅ {tout}{:else}⏳ {restants} {restants > 1 ? pluriel : singulier}{/if}
    </span>
  {/if}
</div>
{#if reste !== null && duree}
  <div class="barre-temps" role="progressbar" aria-label="Temps restant" aria-valuemin="0" aria-valuemax={duree} aria-valuenow={Math.ceil(reste)}>
    <div class="barre-temps-remplie" class:urgent={reste < 6} style="width: {pourcent}%"></div>
  </div>
{/if}
