<script>
  import { rejouer, retourSalon } from '../game/reseau.js';
  import { classement, distinctions, emojiAvatar } from '../game/commun.js';
  import Scoreboard from './Scoreboard.svelte';
  import Reactions from './Reactions.svelte';

  // L'instantané de la phase en cours, fourni par App (jamais vide tant que cet écran est affiché).
  export let v;
  $: estHote = v.hoteId === v.moi;
  $: hote = v.joueurs.find((j) => j.id === v.hoteId);
  $: equipe = v.joueurs.filter((j) => !j.spectateur);
  $: liste = classement(equipe);
  $: podium = liste.slice(0, 3);
  // Ordre visuel du podium : 2e, 1er, 3e.
  $: podiumAffiche = podium.length === 3 ? [podium[1], podium[0], podium[2]] : podium;
  $: prix = distinctions(equipe);
  $: gagnants = liste.filter((j) => j.rang === 1);

  // Pluie de confettis (décor).
  const CONFETTIS = Array.from({ length: 36 }, (_, i) => ({
    id: i,
    x: Math.random() * 100,
    delai: Math.random() * 2.5,
    duree: 3 + Math.random() * 3,
    forme: ['🎉', '✨', '🎊', '⭐', '🟡', '🟣'][i % 6],
  }));
</script>

<div class="confettis" aria-hidden="true">
  {#each CONFETTIS as c (c.id)}
    <span class="confetti" style="left: {c.x}%; animation-delay: {c.delai}s; animation-duration: {c.duree}s">{c.forme}</span>
  {/each}
</div>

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
    <Scoreboard {liste} moi={v.moi} />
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

  <Reactions />

  {#if estHote}
    <button class="bouton bouton-principal bouton-large" on:click={rejouer}>Rejouer avec les mêmes joueurs</button>
    <button class="bouton bouton-secondaire" on:click={retourSalon}>Retour au salon</button>
  {:else}
    <p class="attente-hote">⏳ En attente de {hote?.nom ?? 'l’hôte'} pour la suite…</p>
  {/if}
</section>
