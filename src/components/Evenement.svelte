<script>
  // Écran d'annonce d'un événement aléatoire, avant le vote.
  import { onMount, onDestroy } from 'svelte';
  import { etat, commencerVote } from '../game/store.js';
  import { EVENEMENTS, FORMES, joueurParId, emojiAvatar, ordreAffichage } from '../game/engine.js';

  $: m = $etat.manche;
  $: ev = m?.evenement;
  $: infos = EVENEMENTS[ev?.type];
  $: finale = m?.index === $etat.ordre.length - 1;
  $: sosie = ev?.type === 'sosie' ? joueurParId($etat, ev.sosieId) : null;
  $: corbeau = ev?.type === 'corbeau' ? joueurParId($etat, ev.corbeauId) : null;
  $: carte = $etat.cartes[m?.auteurId];
  $: ordre = carte ? ordreAffichage(carte, $etat.reglages.mode) : [];

  let reste = 10;
  let chrono;

  onMount(() => {
    if ($etat.manche?.evenement?.type !== 'sosie') return;
    const debut = Date.now();
    chrono = setInterval(() => {
      reste = Math.max(0, 10 - Math.floor((Date.now() - debut) / 1000));
      if (reste === 0) clearInterval(chrono);
    }, 250);
  });
  onDestroy(() => clearInterval(chrono));
</script>

<section class="ecran evenement">
  {#if finale}<p class="bandeau bandeau-finale">Manche finale : tous les points sont doublés</p>{/if}

  <div class="carte-papier carte-evenement">
    <div class="gros-avatar" aria-hidden="true">{infos?.emoji}</div>
    <h2 class="titre-ecran sombre">{infos?.nom}</h2>

    {#if ev?.type === 'sosie'}
      <p>
        <strong>{emojiAvatar(sosie?.avatar)} {sosie?.nom}</strong> est le Sosie. Il défend la carte ci-dessous à voix
        haute, comme si c’était la sienne. Il ne sait pas laquelle est fausse !
      </p>
      <p class="petit">
        Chaque joueur qui le prend pour l’auteur lui rapporte 100 points. Si personne ne le croit, le vrai auteur gagne 50 points.
      </p>
      <ul class="affirmations-publiques">
        {#each ordre as i, pos}
          <li class="affirmation couleur-{pos}">
            <span class="forme" aria-hidden="true">{FORMES[pos]}</span>
            <span class="texte"
              >{$etat.reglages.mode === 'inconnue' && i === carte.indexCachee
                ? '❓ L’inconnue'
                : carte.affirmations[i].texte}</span
            >
          </li>
        {/each}
      </ul>
      <p class="chrono-sosie" aria-live="off">{reste > 0 ? `${reste} s pour convaincre` : 'Temps écoulé'}</p>
    {:else if ev?.type === 'eclipse'}
      <p>Les affirmations sont à moitié masquées et se dévoilent avec le temps.</p>
      <p class="petit">
        Plus tu réponds tôt, plus tes points sont multipliés, jusqu’à ×2. Le minuteur est de {m.minuteur} secondes.
      </p>
    {:else if ev?.type === 'corbeau'}
      <p>
        <strong>{emojiAvatar(corbeau?.avatar)} {corbeau?.nom}</strong> est en tête : c’est lui le Corbeau. Il vote en premier
        et son vote est affiché à tous les suivants.
      </p>
      <p class="petit">
        Copie-le ou contre-le. Les derniers du classement reçoivent une plume : +50 points.
      </p>
    {/if}
  </div>

  <button class="bouton bouton-principal bouton-large" on:click={commencerVote}>Passer au vote</button>
</section>
