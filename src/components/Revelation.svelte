<script>
  import { etat, avancerRevelation, mancheSuivante } from '../game/store.js';
  import { FORMES, ordreAffichage, classement, emojiAvatar, joueurParId } from '../game/engine.js';
  import Scoreboard from './Scoreboard.svelte';

  $: m = $etat.manche;
  $: r = $etat.resultat;
  $: etape = $etat.etapeRevelation;
  $: mode = $etat.reglages.mode;
  $: carte = $etat.cartes[m.auteurId];
  $: auteur = joueurParId($etat, m.auteurId);
  $: ordre = ordreAffichage(carte, mode);
  $: derniere = m.index === $etat.ordre.length - 1;
  $: liste = classement($etat.joueurs);
  $: demasqueurs = m.votes.filter((v) => v.choixAuteur === m.auteurId).map((v) => joueurParId($etat, v.votantId));
  $: sosie = r?.sosie ? joueurParId($etat, r.sosie.id) : null;
  $: detailsTries = [...$etat.joueurs]
    .filter((j) => r.details[j.id].length)
    .sort((a, b) => r.deltas[b.id] - r.deltas[a.id]);

  const titres = ['Les votes sont faits', 'Voici le mensonge', 'Et l’auteur est…', 'Les points de la manche'];
  const boutons = ['🥁 Révéler le mensonge', '🕵️ Révéler l’auteur', '📊 Voir les points'];

  // Réactions : des emojis qui s'envolent.
  const REACTIONS = ['😂', '😱', '🤯', '👏', '🔥'];
  let flottants = [];
  function reagir(emoji) {
    const id = Math.random();
    flottants = [...flottants, { id, emoji, x: 8 + Math.random() * 80 }];
    setTimeout(() => (flottants = flottants.filter((f) => f.id !== id)), 1900);
  }
</script>

<section class="ecran revelation">
  {#if r?.finale}<p class="bandeau bandeau-finale">Manche finale : points ×2</p>{/if}
  <h2 class="titre-ecran">{titres[etape]}</h2>

  <ul class="reponses reponses-revelees">
    {#each ordre as i, pos}
      {@const fausse = carte.affirmations[i].fausse}
      {@const cachee = mode === 'inconnue' && i === carte.indexCachee && etape === 0}
      <li class="affirmation couleur-{pos}" class:est-fausse={etape >= 1 && fausse} class:est-vraie={etape >= 1 && !fausse}>
        <span class="forme" aria-hidden="true">{FORMES[pos]}</span>
        <span class="texte">{cachee ? '❓ L’inconnue' : carte.affirmations[i].texte}</span>
        {#if etape >= 1}
          <span class="tampon" class:tampon-vrai={!fausse}>{fausse ? 'FAUX' : 'VRAI'}</span>
          {#if r.parAffirmation[i].length}
            <span class="votants" aria-label="Ont voté pour celle-ci">
              {#each r.parAffirmation[i] as id}
                <span class="mini-avatar" title={joueurParId($etat, id)?.nom}>{emojiAvatar(joueurParId($etat, id)?.avatar)}</span>
              {/each}
            </span>
          {/if}
        {/if}
      </li>
    {/each}
  </ul>
  {#if etape >= 1 && r.sansReponse.length}
    <p class="petit-blanc">Sans réponse : {r.sansReponse.map((id) => joueurParId($etat, id)?.nom).join(', ')}</p>
  {/if}

  {#if etape >= 2}
    <div class="carte-papier bloc-auteur">
      <div class="gros-avatar" aria-hidden="true">{emojiAvatar(auteur.avatar)}</div>
      <p class="auteur-nom">C’était {auteur.nom} !</p>
      <p>
        {#if demasqueurs.length}
          Démasqué par {demasqueurs.map((j) => j.nom).join(', ')}.
        {:else}
          Personne ne l’a démasqué.
        {/if}
      </p>
      {#if sosie}
        <p>
          🎭 {sosie.nom} jouait le sosie :
          {r.sosie.convaincus
            ? `${r.sosie.convaincus} joueur${r.sosie.convaincus > 1 ? 's' : ''} l’ont cru.`
            : 'personne ne l’a cru.'}
        </p>
      {/if}
    </div>
  {/if}

  {#if etape >= 3}
    <div class="carte-papier">
      <Scoreboard {liste} deltas={r.deltas} mouvements={r.mouvements} />
    </div>
    {#if detailsTries.length}
      <ul class="detail-points">
        {#each detailsTries as j (j.id)}
          <li>
            <strong>{emojiAvatar(j.avatar)} {j.nom} +{r.deltas[j.id]}</strong>
            <span>
              {r.details[j.id].map((l) => `${l.libelle} +${l.points}`).join(' · ')}
              {#if r.etiquettes[j.id].length} · {r.etiquettes[j.id].join(' · ')}{/if}
            </span>
          </li>
        {/each}
      </ul>
    {/if}
  {/if}

  <div class="reactions" aria-label="Réactions">
    {#each REACTIONS as emoji}
      <button class="reaction" on:click={() => reagir(emoji)} aria-label={`Réagir ${emoji}`}>{emoji}</button>
    {/each}
  </div>
  <div class="flottants" aria-hidden="true">
    {#each flottants as f (f.id)}
      <span class="flottant" style="left: {f.x}%">{f.emoji}</span>
    {/each}
  </div>

  {#if etape < 3}
    <button class="bouton bouton-principal bouton-large" on:click={avancerRevelation}>{boutons[etape]}</button>
  {:else}
    <button class="bouton bouton-principal bouton-large" on:click={mancheSuivante}>
      {derniere ? '🏆 Résultats finaux' : 'Manche suivante'}
    </button>
  {/if}
</section>
