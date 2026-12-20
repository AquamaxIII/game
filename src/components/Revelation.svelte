<script>
  import { suivant, horloge } from '../game/reseau.js';
  import { FORMES, classement, emojiAvatar } from '../game/commun.js';
  import Scoreboard from './Scoreboard.svelte';
  import Reactions from './Reactions.svelte';

  // L'instantané de la phase en cours, fourni par App (jamais vide tant que cet écran est affiché).
  export let v;
  $: m = v.manche;
  $: r = m.resultat;
  $: etape = v.etapeRevelation;
  $: estHote = v.hoteId === v.moi;
  $: derniere = m.index === m.total - 1;
  $: auteur = m.auteurId ? v.joueurs.find((j) => j.id === m.auteurId) : null;
  $: liste = classement(v.joueurs.filter((j) => !j.spectateur));
  $: reste = v.echeance ? Math.max(0, (v.echeance - $horloge) / 1000) : null;
  $: demasqueurs = (r?.demasqueurs ?? []).map((id) => v.joueurs.find((j) => j.id === id)).filter(Boolean);
  $: sosie = r?.sosie ? v.joueurs.find((j) => j.id === r.sosie.id) : null;
  $: detailsTries = r?.deltas
    ? v.joueurs.filter((j) => r.details[j.id]?.length).sort((a, b) => r.deltas[b.id] - r.deltas[a.id])
    : [];

  const titres = ['Les votes sont faits', 'Voici le mensonge', 'Et l’auteur est…', 'Les points de la manche'];

  function joueur(id) {
    return v.joueurs.find((j) => j.id === id);
  }
</script>

<section class="ecran revelation">
  {#if m.finale}<p class="bandeau bandeau-finale">Manche finale : points ×2</p>{/if}
  <h2 class="titre-ecran">{titres[etape]}</h2>

  <ul class="reponses reponses-revelees">
    {#each m.ordre as i, pos}
      {@const fausse = m.indexFausse === i}
      <li
        class="affirmation couleur-{pos}"
        class:est-fausse={etape >= 1 && fausse}
        class:est-vraie={etape >= 1 && !fausse}
      >
        <span class="forme" aria-hidden="true">{FORMES[pos]}</span>
        <span class="texte">{m.affirmations[i].texte ?? '❓ L’inconnue'}</span>
        {#if etape >= 1}
          <span class="tampon" class:tampon-vrai={!fausse}>{fausse ? 'FAUX' : 'VRAI'}</span>
          {#if r.parAffirmation[i]?.length}
            <span class="votants" aria-label="Ont voté pour celle-ci">
              {#each r.parAffirmation[i] as id}
                <span class="mini-avatar" title={joueur(id)?.nom}>{emojiAvatar(joueur(id)?.avatar)}</span>
              {/each}
            </span>
          {/if}
        {/if}
      </li>
    {/each}
  </ul>
  {#if etape >= 1 && r.sansReponse?.length}
    <p class="petit-blanc">Sans réponse : {r.sansReponse.map((id) => joueur(id)?.nom).join(', ')}</p>
  {/if}

  {#if etape >= 2 && auteur}
    <div class="carte-papier bloc-auteur">
      <div class="gros-avatar" aria-hidden="true">{emojiAvatar(auteur.avatar)}</div>
      <p class="auteur-nom">C’était {auteur.nom}{auteur.id === v.moi ? ' (toi)' : ''} !</p>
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

  {#if etape >= 3 && r.deltas}
    <div class="carte-papier">
      <Scoreboard {liste} deltas={r.deltas} mouvements={r.mouvements} moi={v.moi} />
    </div>
    {#if detailsTries.length}
      <ul class="detail-points">
        {#each detailsTries as j (j.id)}
          <li>
            <strong>{emojiAvatar(j.avatar)} {j.nom} +{r.deltas[j.id]}</strong>
            <span>
              {r.details[j.id].map((l) => `${l.libelle} +${l.points}`).join(' · ')}
              {#if r.etiquettes[j.id]?.length} · {r.etiquettes[j.id].join(' · ')}{/if}
            </span>
          </li>
        {/each}
      </ul>
    {/if}
  {/if}

  <Reactions />

  {#if reste !== null}
    <p class="petit-blanc centre">
      {etape < 3 ? 'Suite' : derniere ? 'Résultats finaux' : 'Manche suivante'} dans {Math.ceil(reste)} s
    </p>
  {/if}
  {#if estHote}
    <button class="bouton bouton-principal bouton-large" on:click={suivant}>
      {etape === 0 ? '🥁 Révéler le mensonge' : etape === 1 ? '🕵️ Révéler l’auteur' : etape === 2 ? '📊 Voir les points' : derniere ? '🏆 Résultats finaux' : 'Manche suivante'}
    </button>
  {/if}
</section>
