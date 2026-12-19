<script>
  import { etat, ajouterJoueur, retirerJoueur, reglage, demarrer, chargerDemo } from '../game/store.js';
  import { AVATARS, MIN_JOUEURS, MAX_JOUEURS, MODES, emojiAvatar } from '../game/engine.js';

  let nom = '';
  let avatar = null;
  let erreur = '';
  let champNom;

  $: pris = new Set($etat.joueurs.map((j) => j.avatar));
  // Si l'avatar choisi est pris (ou pas encore choisi), on propose le premier libre.
  $: if (avatar === null || pris.has(avatar)) avatar = AVATARS.find((a) => !pris.has(a.id))?.id ?? null;
  $: complet = $etat.joueurs.length >= MAX_JOUEURS;
  $: manque = MIN_JOUEURS - $etat.joueurs.length;

  function ajouter(evenement) {
    evenement.preventDefault();
    erreur = ajouterJoueur(nom, avatar) || '';
    if (!erreur) {
      nom = '';
      champNom?.focus();
    }
  }

  function lancer() {
    erreur = demarrer() || '';
  }
</script>

<section class="ecran lobby">
  <h1 class="titre-jeu"><span>Deux vérités</span><span>et un mensonge</span></h1>
  <p class="accroche">Trouve la fausse affirmation. Démasque celui qui l’a écrite.</p>

  <div class="carte-papier">
    <h2 class="titre-bloc">Les joueurs ({$etat.joueurs.length}/{MAX_JOUEURS})</h2>

    {#if $etat.joueurs.length}
      <ul class="liste-joueurs">
        {#each $etat.joueurs as j (j.id)}
          <li class="jeton-joueur">
            <span aria-hidden="true">{emojiAvatar(j.avatar)}</span>
            <span>{j.nom}</span>
            <button class="retirer" on:click={() => retirerJoueur(j.id)} aria-label={`Retirer ${j.nom}`}>×</button>
          </li>
        {/each}
      </ul>
    {:else}
      <p class="vide">Personne pour l’instant. Ajoute au moins {MIN_JOUEURS} joueurs.</p>
    {/if}

    {#if !complet}
      <form class="formulaire-joueur" on:submit={ajouter}>
        <label class="etiquette" for="pseudo">Pseudo</label>
        <input
          id="pseudo"
          class="saisie"
          type="text"
          maxlength="14"
          autocomplete="off"
          placeholder="Ton pseudo"
          bind:value={nom}
          bind:this={champNom}
        />
        <div class="avatars" role="radiogroup" aria-label="Avatar">
          {#each AVATARS as a (a.id)}
            <button
              type="button"
              class="avatar-choix"
              class:choisi={avatar === a.id}
              disabled={pris.has(a.id)}
              role="radio"
              aria-checked={avatar === a.id}
              aria-label={a.nom}
              on:click={() => (avatar = a.id)}>{a.emoji}</button
            >
          {/each}
        </div>
        <button class="bouton bouton-secondaire" type="submit">Ajouter ce joueur</button>
      </form>
    {/if}
    {#if erreur}<p class="erreur" role="alert">{erreur}</p>{/if}
  </div>

  <div class="carte-papier">
    <h2 class="titre-bloc">Réglages</h2>

    <fieldset class="groupe">
      <legend>Mode de jeu</legend>
      {#each Object.entries(MODES) as [cle, mode]}
        <label class="option-radio">
          <input
            type="radio"
            name="mode"
            value={cle}
            checked={$etat.reglages.mode === cle}
            on:change={() => reglage('mode', cle)}
          />
          <span><strong>{mode.nom}</strong><small>{mode.description}</small></span>
        </label>
      {/each}
    </fieldset>

    <fieldset class="groupe">
      <legend>Temps pour voter</legend>
      <div class="segments">
        {#each [0, 20, 30, 45] as s}
          <label class="segment">
            <input
              type="radio"
              name="minuteur"
              value={s}
              checked={$etat.reglages.minuteur === s}
              on:change={() => reglage('minuteur', s)}
            />
            <span>{s === 0 ? 'Sans' : `${s} s`}</span>
          </label>
        {/each}
      </div>
    </fieldset>

    <label class="option-case">
      <input
        type="checkbox"
        checked={$etat.reglages.evenements}
        on:change={(e) => reglage('evenements', e.currentTarget.checked)}
      />
      <span><strong>Événements surprise</strong><small>Le Sosie, l’Éclipse, le Corbeau : tout peut basculer jusqu’à la fin.</small></span>
    </label>
  </div>

  <button class="bouton bouton-principal bouton-large" disabled={manque > 0} on:click={lancer}>
    {manque > 0 ? `Il manque ${manque} joueur${manque > 1 ? 's' : ''}` : 'Lancer la partie'}
  </button>
  <button class="bouton bouton-discret" on:click={chargerDemo}>Partie de test (4 joueurs prêts)</button>

  <details class="regles">
    <summary>Comment jouer ?</summary>
    <ol>
      <li>Chacun écrit en secret 3 affirmations sur lui : 2 vraies, 1 fausse.</li>
      <li>À chaque manche, une carte anonyme apparaît. Tout le monde vote, chacun son tour sur le même téléphone.</li>
      <li>Trouve le mensonge, démasque l’auteur, ou les deux pour le combo.</li>
      <li>Si on te devine mal, c’est toi qui marques : un bon bluff rapporte.</li>
    </ol>
  </details>
</section>
