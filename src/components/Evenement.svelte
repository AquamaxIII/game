<script>
  // Annonce d'un événement aléatoire, avant le vote.
  import { envoyerPlaidoirie, suivant } from '../game/reseau.js';
  import { EVENEMENTS, DUREES, FORMES, emojiAvatar } from '../game/commun.js';
  import Chrono from './Chrono.svelte';

  let texte = '';

  // L'instantané de la phase en cours, fourni par App (jamais vide tant que cet écran est affiché).
  export let v;
  $: m = v.manche;
  $: ev = m.evenement;
  $: infos = EVENEMENTS[ev.type];
  $: estHote = v.hoteId === v.moi;
  $: sosie = ev.type === 'sosie' ? v.joueurs.find((j) => j.id === ev.sosieId) : null;
  $: corbeau = ev.type === 'corbeau' ? v.joueurs.find((j) => j.id === ev.corbeauId) : null;
  $: jeSuisSosie = sosie?.id === v.moi;
  $: envoyee = Boolean(m.plaidoirie);
</script>

<section class="ecran evenement">
  {#if m.finale}<p class="bandeau bandeau-finale">Manche finale : tous les points sont doublés</p>{/if}
  <Chrono echeance={v.echeance} duree={ev.type === 'sosie' ? DUREES.plaidoirie : DUREES.evenement} />

  <div class="carte-papier carte-evenement">
    <div class="gros-avatar" aria-hidden="true">{infos.emoji}</div>
    <h2 class="titre-ecran sombre">{infos.nom}</h2>

    {#if ev.type === 'sosie'}
      <p>
        <strong>{emojiAvatar(sosie?.avatar)} {sosie?.nom}{jeSuisSosie ? ' (toi)' : ''}</strong> est le Sosie. Il doit défendre
        la carte ci-dessous comme si c’était la sienne. Il ne sait pas laquelle est fausse !
      </p>
      <p class="petit">
        Chaque joueur qui le prend pour l’auteur lui rapporte 100 points. Si personne ne le croit, le vrai auteur gagne 50 points.
      </p>
      <ul class="affirmations-publiques">
        {#each m.ordre as i, pos}
          <li class="affirmation couleur-{pos}">
            <span class="forme" aria-hidden="true">{FORMES[pos]}</span>
            <span class="texte">{m.affirmations[i].texte ?? '❓ L’inconnue'}</span>
          </li>
        {/each}
      </ul>

      {#if jeSuisSosie}
        {#if envoyee}
          <p class="petit">Ta défense est envoyée. Le vote commence…</p>
        {:else}
          <label class="etiquette" for="defense">Ta plaidoirie (100 caractères max)</label>
          <textarea
            id="defense"
            class="saisie"
            rows="2"
            maxlength="100"
            placeholder="Convaincs-les que cette carte est la tienne…"
            bind:value={texte}
          ></textarea>
          <button class="bouton bouton-principal" on:click={() => envoyerPlaidoirie(texte)}>Envoyer ma défense</button>
        {/if}
      {:else}
        <p class="petit">⏳ {sosie?.nom} prépare sa défense…</p>
      {/if}
    {:else if ev.type === 'eclipse'}
      <p>Les affirmations sont à moitié masquées et se dévoilent avec le temps.</p>
      <p class="petit">Plus tu réponds tôt, plus tes points sont multipliés, jusqu’à ×2.</p>
    {:else if ev.type === 'corbeau'}
      <p>
        <strong>{emojiAvatar(corbeau?.avatar)} {corbeau?.nom}{corbeau?.id === v.moi ? ' (toi)' : ''}</strong> est en tête : c’est
        le Corbeau. Son vote est affiché à tous dès qu’il vote.
      </p>
      <p class="petit">Copie-le ou contre-le. Les derniers du classement reçoivent une plume : +50 points.</p>
    {/if}
  </div>

  {#if estHote}
    <button class="bouton bouton-discret" on:click={suivant}>Passer au vote</button>
  {/if}
</section>
