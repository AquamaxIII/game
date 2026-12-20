<script>
  import { onMount } from 'svelte';
  import { vue, lien, info, derniereReaction, reprendre, quitter } from './game/reseau.js';
  import {
    musiqueActive,
    effetsActifs,
    basculerMusique,
    basculerEffets,
    demarrerAudio,
    definirAmbiance,
    jouerEffet,
    vibrer,
  } from './game/audio.js';
  import { emojiAvatar } from './game/commun.js';
  import Accueil from './components/Accueil.svelte';
  import Salon from './components/Salon.svelte';
  import Ecriture from './components/Ecriture.svelte';
  import Evenement from './components/Evenement.svelte';
  import Vote from './components/Vote.svelte';
  import Revelation from './components/Revelation.svelte';
  import Final from './components/Final.svelte';

  let flottants = [];
  let lienCopie = false;

  onMount(() => {
    reprendre(); // retrouve la partie en cours dans cet onglet, s'il y en a une
    window.addEventListener('pointerdown', demarrerAudio, { once: true });
    window.addEventListener('keydown', demarrerAudio, { once: true });
  });

  $: phase = $vue?.phase ?? null;

  // Chaque écran reçoit le dernier état reçu POUR SA PHASE. Ainsi, quand la phase change (ou qu'on
  // quitte le salon), un écran en train de disparaître ne se retrouve jamais avec des données vides.
  let parPhase = {};
  $: if ($vue) parPhase = { ...parPhase, [$vue.phase]: $vue };
  $: definirAmbiance(phase === 'vote' || phase === 'evenement' ? 'vote' : phase === 'final' ? 'final' : 'calme');

  // Effets sonores aux grands moments.
  let avant = { phase: null, etape: -1, manche: -1 };
  $: sonsDeTransition($vue);

  function sonsDeTransition(v) {
    if (!v) {
      avant = { phase: null, etape: -1, manche: -1 };
      return;
    }
    const etape = v.phase === 'revelation' ? v.etapeRevelation : -1;
    const manche = v.manche?.index ?? -1;
    if (v.phase === avant.phase && etape === avant.etape && manche === avant.manche) return;
    if (v.phase === 'evenement' && avant.phase !== 'evenement') {
      jouerEffet('evenement');
      vibrer(60);
    } else if (v.phase === 'revelation' && etape === 1) {
      jouerEffet('tampon');
      vibrer(40);
    } else if (v.phase === 'revelation' && etape === 3) {
      jouerEffet('valide');
    } else if (v.phase === 'final' && avant.phase !== 'final') {
      jouerEffet('fanfare');
      vibrer([80, 60, 120]);
    } else if (v.phase === 'vote' && avant.phase !== 'vote') {
      jouerEffet('clic');
    }
    avant = { phase: v.phase, etape, manche };
  }

  // Les réactions des autres joueurs flottent sur l'écran.
  $: if ($derniereReaction) afficherReaction($derniereReaction);

  function afficherReaction(r) {
    const j = $vue?.joueurs.find((x) => x.id === r.de);
    flottants = [...flottants, { id: r.n, emoji: r.emoji, qui: j ? emojiAvatar(j.avatar) : '', x: 8 + Math.random() * 78 }];
    jouerEffet('pop');
    setTimeout(() => (flottants = flottants.filter((f) => f.id !== r.n)), 2100);
  }

  async function copierLien() {
    const adresse = `${location.origin}${location.pathname}?salon=${$vue.code}`;
    try {
      await navigator.clipboard.writeText(adresse);
      lienCopie = true;
      setTimeout(() => (lienCopie = false), 1800);
    } catch {
      window.prompt('Copie ce lien :', adresse);
    }
  }

  function sortir() {
    if (window.confirm('Quitter le salon ?')) quitter();
  }
</script>

<main class="application">
  <header class="entete">
    <span class="logo">2 vérités, 1 mensonge</span>
    {#if $vue}
      <button class="puce-code" on:click={copierLien} title="Copier le lien d’invitation">
        {lienCopie ? 'Lien copié ✔' : $vue.code}
      </button>
    {/if}
    <button class="icone" aria-pressed={$musiqueActive} aria-label="Musique" on:click={basculerMusique}>
      {$musiqueActive ? '🎵' : '🔇'}
    </button>
    <button class="icone" aria-pressed={$effetsActifs} aria-label="Effets sonores" on:click={basculerEffets}>
      {$effetsActifs ? '🔔' : '🔕'}
    </button>
    {#if $vue}<button class="quitter" on:click={sortir}>Quitter</button>{/if}
  </header>

  {#if $lien.statut === 'reconnexion'}
    <p class="bandeau-lien" role="status">📡 Connexion perdue : reconnexion en cours…</p>
  {/if}
  {#if $info}<p class="toast" role="status">{$info}</p>{/if}

  {#if !$vue}
    <Accueil />
  {:else if phase === 'attente' && parPhase.attente}
    <Salon v={parPhase.attente} />
  {:else if phase === 'ecriture' && parPhase.ecriture}
    <Ecriture v={parPhase.ecriture} />
  {:else if phase === 'evenement' && parPhase.evenement}
    <Evenement v={parPhase.evenement} />
  {:else if phase === 'vote' && parPhase.vote}
    <Vote v={parPhase.vote} />
  {:else if phase === 'revelation' && parPhase.revelation}
    <Revelation v={parPhase.revelation} />
  {:else if phase === 'final' && parPhase.final}
    <Final v={parPhase.final} />
  {/if}

  <div class="flottants" aria-hidden="true">
    {#each flottants as f (f.id)}
      <span class="flottant" style="left: {f.x}%">
        <span class="flottant-qui">{f.qui}</span>{f.emoji}
      </span>
    {/each}
  </div>
</main>
