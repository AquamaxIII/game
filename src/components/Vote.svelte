<script>
  import { onMount, onDestroy } from 'svelte';
  import { etat, soumettreVote, utiliserJoker } from '../game/store.js';
  import { FORMES, ordreAffichage, masquerTexte, emojiAvatar, joueurParId } from '../game/engine.js';

  // Le temps total est fixé à l'arrivée du joueur sur cet écran.
  const total = $etat.manche.minuteur;
  let restant = total;
  let choixFausse = null;
  let choixAuteur = null;
  let envoye = false;
  let minuteur;

  $: m = $etat.manche;
  $: carte = $etat.cartes[m.auteurId];
  $: mode = $etat.reglages.mode;
  $: votant = joueurParId($etat, m.votants[m.rangVote]);
  $: ordre = ordreAffichage(carte, mode);
  $: elimine = m.jokerEnCours;
  $: if (elimine !== null && choixFausse === elimine) choixFausse = null;
  $: eclipse = m.evenement?.type === 'eclipse';
  $: fraction = total ? 0.25 + 0.75 * (1 - restant / total) : 1;
  $: corbeauVote = m.evenement?.type === 'corbeau' && m.rangVote > 0 ? m.votes[0] : null;
  $: corbeau = corbeauVote ? joueurParId($etat, corbeauVote.votantId) : null;
  $: candidats = $etat.joueurs.filter((j) => j.id !== votant?.id);

  function texteDe(i) {
    if (mode === 'inconnue' && i === carte.indexCachee) return '❓ L’inconnue (cachée par l’auteur)';
    const texte = carte.affirmations[i].texte;
    return eclipse ? masquerTexte(texte, m.ordresEclipse[i], fraction) : texte;
  }

  function envoyer() {
    if (envoye) return;
    envoye = true;
    clearInterval(minuteur);
    soumettreVote({
      choixFausse,
      choixAuteur,
      fractionTemps: total ? Math.max(0, restant / total) : 0,
    });
  }

  onMount(() => {
    if (!total) return;
    const debut = Date.now();
    minuteur = setInterval(() => {
      restant = Math.max(0, total - (Date.now() - debut) / 1000);
      if (restant <= 0) envoyer(); // temps écoulé : on envoie ce qui est choisi
    }, 100);
  });
  onDestroy(() => clearInterval(minuteur));
</script>

<section class="ecran vote">
  <div class="entete-vote">
    <span class="jeton-joueur"><span aria-hidden="true">{emojiAvatar(votant?.avatar)}</span> {votant?.nom}</span>
    {#if total}<span class="chrono" class:urgent={restant < 6}>{Math.ceil(restant)} s</span>{/if}
  </div>
  {#if total}
    <div
      class="barre-temps"
      role="progressbar"
      aria-label="Temps restant"
      aria-valuemin="0"
      aria-valuemax={total}
      aria-valuenow={Math.ceil(restant)}
    >
      <div class="barre-temps-remplie" class:urgent={restant < 6} style="width: {(restant / total) * 100}%"></div>
    </div>
  {/if}

  {#if corbeauVote}
    <p class="bandeau bandeau-corbeau">
      🪶 Le Corbeau {emojiAvatar(corbeau?.avatar)} {corbeau?.nom} a voté : mensonge
      {corbeauVote.choixFausse === null ? 'sans réponse' : FORMES[ordre.indexOf(corbeauVote.choixFausse)]}, auteur
      {corbeauVote.choixAuteur === null ? 'sans réponse' : joueurParId($etat, corbeauVote.choixAuteur)?.nom}.
    </p>
  {/if}
  {#if eclipse}
    <p class="bandeau bandeau-eclipse">
      🌘 Éclipse : réponds vite, tes points sont multipliés par ×{(1 + (total ? restant / total : 0)).toFixed(1)} en ce moment.
    </p>
  {/if}

  <h2 class="titre-ecran">Où se cache le mensonge ?</h2>
  <div class="reponses">
    {#each ordre as i, pos}
      <button
        class="reponse couleur-{pos}"
        class:choisie={choixFausse === i}
        class:ecartee={elimine === i}
        disabled={elimine === i}
        aria-pressed={choixFausse === i}
        on:click={() => (choixFausse = i)}
      >
        <span class="forme" aria-hidden="true">{FORMES[pos]}</span>
        <span class="texte">{texteDe(i)}</span>
        {#if choixFausse === i}<span class="coche" aria-hidden="true">✔</span>{/if}
      </button>
    {/each}
  </div>

  {#if votant?.joker && elimine === null}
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

  <button
    class="bouton bouton-principal bouton-large"
    disabled={choixFausse === null || choixAuteur === null}
    on:click={envoyer}>Valider mon vote</button
  >
</section>
