<script>
  import { voter, utiliserJoker, suivant, horloge } from '../game/reseau.js';
  import { FORMES, masquerTexte, emojiAvatar } from '../game/commun.js';
  import { jouerEffet, vibrer } from '../game/audio.js';
  import Chrono from './Chrono.svelte';
  import Reactions from './Reactions.svelte';

  let choixFausse = null;
  let choixAuteur = null;
  let envoye = false;

  // L'instantané de la phase en cours, fourni par App (jamais vide tant que cet écran est affiché).
  export let v;
  $: m = v.manche;
  $: estHote = v.hoteId === v.moi;
  $: eclipse = m.evenement?.type === 'eclipse';
  $: elimine = m.jokerElimine;
  $: if (elimine !== null && choixFausse === elimine) choixFausse = null;
  $: reste = v.echeance ? (v.echeance - $horloge) / 1000 : null;
  $: fraction =
    m.dureeVote && reste !== null ? 0.25 + 0.75 * (1 - Math.min(1, Math.max(0, reste / m.dureeVote))) : 1;
  $: multiplicateur = m.dureeVote && reste !== null ? 1 + Math.min(1, Math.max(0, reste / m.dureeVote)) : 1;
  $: candidats = v.joueurs.filter((j) => j.id !== v.moi && !j.spectateur);
  $: sosie = m.evenement?.type === 'sosie' ? v.joueurs.find((j) => j.id === m.evenement.sosieId) : null;
  $: corbeau = m.evenement?.type === 'corbeau' ? v.joueurs.find((j) => j.id === m.evenement.corbeauId) : null;

  // Si le temps va s'écouler, on envoie ce qui est déjà choisi plutôt que de tout perdre.
  $: if (m.estVotant && !m.aVote && !envoye && reste !== null && reste < 0.8 && (choixFausse !== null || choixAuteur !== null)) {
    envoyer();
  }

  function envoyer() {
    if (envoye) return;
    envoye = true;
    voter(choixFausse, choixAuteur);
    jouerEffet('valide');
    vibrer(30);
  }

  function nom(vue, id) {
    return vue.joueurs.find((j) => j.id === id)?.nom ?? '?';
  }

  function forme(manche, indexAffirmation) {
    return indexAffirmation === null ? 'sans réponse' : FORMES[manche.ordre.indexOf(indexAffirmation)];
  }

  function texteDe(manche, i, fractionVisible, eclipseActive) {
    const a = manche.affirmations[i];
    if (a.texte === null) return '❓ L’inconnue (cachée par l’auteur)';
    return eclipseActive ? masquerTexte(a.texte, manche.ordresEclipse[i], fractionVisible) : a.texte;
  }
</script>

<section class="ecran vote">
  {#if m.finale}<p class="bandeau bandeau-finale">Manche finale : points ×2</p>{/if}
  <Chrono echeance={v.echeance} duree={m.dureeVote} restants={m.restants} />

  {#if m.plaidoirie && sosie}
    <p class="bandeau bandeau-sosie">🎭 La défense de {sosie.nom} : « {m.plaidoirie} »</p>
  {/if}
  {#if eclipse}
    <p class="bandeau bandeau-eclipse">
      🌘 Éclipse : plus tu réponds tôt, plus tes points sont multipliés (×{multiplicateur.toFixed(1)} maintenant).
    </p>
  {/if}
  {#if corbeau}
    <p class="bandeau bandeau-corbeau">
      {#if m.corbeauVote}
        🪶 Le Corbeau {emojiAvatar(corbeau.avatar)} {corbeau.nom} a voté : mensonge {forme(m, m.corbeauVote.choixFausse)}, auteur
        {m.corbeauVote.choixAuteur ? nom(v, m.corbeauVote.choixAuteur) : 'sans réponse'}.
      {:else}
        🪶 Le Corbeau {emojiAvatar(corbeau.avatar)} {corbeau.nom}{corbeau.id === v.moi ? ' (toi)' : ''} n’a pas encore voté : son
        vote s’affichera ici.
      {/if}
    </p>
  {/if}

  {#if m.estAuteur}
    <h2 class="titre-ecran">C’est ta carte !</h2>
    <p class="consigne">Les autres cherchent ton mensonge et ton identité. Plus ils se trompent, plus tu marques.</p>
    <ul class="reponses">
      {#each m.ordre as i, pos}
        <li class="affirmation couleur-{pos}">
          <span class="forme" aria-hidden="true">{FORMES[pos]}</span>
          <span class="texte">{m.affirmations[i].texte}</span>
          <span class="badge-carte">{m.indexFausse === i ? '🤥 mensonge' : '✅ vrai'}</span>
        </li>
      {/each}
    </ul>
    <Reactions />
  {:else if !m.estVotant}
    <h2 class="titre-ecran">👀 Tu regardes cette partie</h2>
    <p class="consigne">Tu n’as pas envoyé de carte à temps, tu ne votes pas cette fois.</p>
    <ul class="reponses">
      {#each m.ordre as i, pos}
        <li class="affirmation couleur-{pos}">
          <span class="forme" aria-hidden="true">{FORMES[pos]}</span>
          <span class="texte">{texteDe(m, i, fraction, eclipse)}</span>
        </li>
      {/each}
    </ul>
    <Reactions />
  {:else if m.aVote}
    <div class="carte-papier carte-confirmation">
      <p class="gros-emoji" aria-hidden="true">✅</p>
      <h2 class="titre-bloc">Vote envoyé</h2>
      <p>
        Mensonge : <strong>{forme(m, m.monVote?.choixFausse ?? null)}</strong> · Auteur :
        <strong>{m.monVote?.choixAuteur ? nom(v, m.monVote.choixAuteur) : 'sans réponse'}</strong>
      </p>
      <p class="petit">On attend les autres joueurs…</p>
    </div>
    <Reactions />
  {:else}
    <h2 class="titre-ecran">Où se cache le mensonge ?</h2>
    <div class="reponses">
      {#each m.ordre as i, pos}
        <button
          class="reponse couleur-{pos}"
          class:choisie={choixFausse === i}
          class:ecartee={elimine === i}
          disabled={elimine === i}
          aria-pressed={choixFausse === i}
          on:click={() => (choixFausse = i)}
        >
          <span class="forme" aria-hidden="true">{FORMES[pos]}</span>
          <span class="texte">{texteDe(m, i, fraction, eclipse)}</span>
          {#if choixFausse === i}<span class="coche" aria-hidden="true">✔</span>{/if}
        </button>
      {/each}
    </div>

    {#if m.jokerDispo}
      <button class="bouton bouton-discret" on:click={utiliserJoker}>
        🃏 Joker : écarter une réponse (mensonge trouvé = points ÷2)
      </button>
    {/if}

    <h2 class="titre-ecran">Qui a écrit cette carte ?</h2>
    <div class="candidats">
      {#each candidats as j (j.id)}
        <button
          class="pastille-joueur"
          class:choisie={choixAuteur === j.id}
          aria-pressed={choixAuteur === j.id}
          on:click={() => (choixAuteur = j.id)}
        >
          <span aria-hidden="true">{emojiAvatar(j.avatar)}</span>
          {j.nom}
        </button>
      {/each}
    </div>

    <button class="bouton bouton-principal bouton-large" disabled={choixFausse === null || choixAuteur === null} on:click={envoyer}>
      Valider mon vote
    </button>
  {/if}

  {#if estHote && m.dureeVote === 0 && m.restants > 0}
    <button class="bouton bouton-discret" on:click={suivant}>Terminer le vote sans attendre</button>
  {/if}
</section>
