<script>
  import { etat, rejouer, nouvellePartie } from '../game/store.js';
  import { classement, distinctions, emojiAvatar } from '../game/engine.js';
  import Scoreboard from './Scoreboard.svelte';

  $: liste = classement($etat.joueurs);
  $: podium = liste.slice(0, 3);
  // Ordre visuel du podium : 2e, 1er, 3e.
  $: podiumAffiche = podium.length === 3 ? [podium[1], podium[0], podium[2]] : podium;
  $: prix = distinctions($etat);
  $: gagnants = liste.filter((j) => j.rang === 1);
</script>

<section class="ecran final">
  <h1 class="titre-jeu petit-titre">
    {gagnants.length > 1 ? 'Égalité en tête !' : `${gagnants[0]?.nom} gagne !`}
  </h1>

  <div class="podium">
    {#each podiumAffiche as j (j.id)}
      <div class="marche marche-{j.rang}">
        <span class="gros-avatar petit" aria-hidden="true">{emojiAvatar(j.avatar)}</span>
        <span class="podium-nom">{j.nom}</span>
        <span class="podium-score">{j.score}</span>
        <span class="bloc-podium">{j.rang}</span>
      </div>
    {/each}
  </div>

  <div class="carte-papier">
    <h2 class="titre-bloc">Classement final</h2>
    <Scoreboard {liste} />
  </div>

  {#if prix.length}
    <div class="carte-papier">
      <h2 class="titre-bloc">Les distinctions</h2>
      <ul class="distinctions">
        {#each prix as p (p.cle)}
          <li>
            <span class="emoji-prix" aria-hidden="true">{p.emoji}</span>
            <span>
              <strong>{p.titre}</strong>
              <small>{p.joueurs.map((j) => j.nom).join(', ')} {p.detail} ({p.valeur})</small>
            </span>
          </li>
        {/each}
      </ul>
    </div>
  {/if}

  <button class="bouton bouton-principal bouton-large" on:click={rejouer}>Rejouer avec les mêmes joueurs</button>
  <button class="bouton bouton-secondaire" on:click={nouvellePartie}>Nouvelle partie</button>
</section>
