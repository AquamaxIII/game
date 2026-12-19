<script>
  import { etat, confirmerPassage, nouvellePartie } from './game/store.js';
  import { joueurQuiEcrit, votantCourant } from './game/engine.js';
  import Lobby from './components/Lobby.svelte';
  import Passage from './components/Passage.svelte';
  import Ecriture from './components/Ecriture.svelte';
  import Evenement from './components/Evenement.svelte';
  import Vote from './components/Vote.svelte';
  import Revelation from './components/Revelation.svelte';
  import Final from './components/Final.svelte';

  $: phase = $etat.phase;
  $: m = $etat.manche;
  $: enPartie = phase !== 'lobby' && phase !== 'final';

  function quitter() {
    if (window.confirm('Quitter la partie en cours ? Les scores seront perdus.')) nouvellePartie();
  }
</script>

<main class="application">
  {#if enPartie}
    <header class="entete">
      <span class="logo">2 vérités, 1 mensonge</span>
      {#if m && phase !== 'ecriture'}
        <span class="etiquette-manche">Manche {m.index + 1}/{$etat.ordre.length}</span>
      {:else if phase === 'ecriture'}
        <span class="etiquette-manche">Écriture {$etat.ecriture.rang + 1}/{$etat.ecriture.ordre.length}</span>
      {/if}
      <button class="quitter" on:click={quitter}>Quitter</button>
    </header>
  {/if}

  {#if phase === 'lobby'}
    <Lobby />
  {:else if phase === 'ecriture'}
    {#key $etat.ecriture.rang}
      {#if $etat.ecriture.passage}
        <Passage
          joueur={joueurQuiEcrit($etat)}
          consigne="Les autres, détournez le regard : c’est le moment d’écrire en secret."
          bouton="C’est moi, j’écris"
          surConfirmer={confirmerPassage}
        />
      {:else}
        <Ecriture />
      {/if}
    {/key}
  {:else if phase === 'evenement'}
    <Evenement />
  {:else if phase === 'vote'}
    {#key `${m.index}-${m.rangVote}`}
      {#if m.passage}
        <Passage
          joueur={votantCourant($etat)}
          consigne="Tu vas voter en secret. Les autres, ne regardez pas l’écran."
          bouton="C’est moi, je vote"
          surConfirmer={confirmerPassage}
        />
      {:else}
        <Vote />
      {/if}
    {/key}
  {:else if phase === 'revelation'}
    <Revelation />
  {:else if phase === 'final'}
    <Final />
  {/if}
</main>
