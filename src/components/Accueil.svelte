<script>
  import { onMount } from 'svelte';
  import { AVATARS } from '../game/commun.js';
  import { creerSalon, rejoindreSalon, lien, lireProfil } from '../game/reseau.js';
  import { demarrerAudio } from '../game/audio.js';

  const profil = lireProfil();
  let nom = profil.nom ?? '';
  let avatar = AVATARS.some((a) => a.id === profil.avatar)
    ? profil.avatar
    : AVATARS[Math.floor(Math.random() * AVATARS.length)].id;
  let code = '';
  let invite = false; // arrivé par un lien ou un QR code
  let erreurLocale = '';

  onMount(() => {
    const c = new URLSearchParams(location.search).get('salon') ?? '';
    code = c.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
    invite = code.length === 4;
  });

  $: occupe = $lien.statut === 'connexion';
  $: erreur = erreurLocale || $lien.erreur;

  function saisirCode() {
    code = code.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
  }

  function pseudoOk() {
    if (!nom.trim()) {
      erreurLocale = 'Écris d’abord ton pseudo.';
      return false;
    }
    erreurLocale = '';
    return true;
  }

  function creer() {
    if (!pseudoOk()) return;
    demarrerAudio();
    creerSalon(nom.trim(), avatar);
  }

  function rejoindre() {
    if (!pseudoOk()) return;
    if (code.length !== 4) {
      erreurLocale = 'Le code du salon fait 4 lettres.';
      return;
    }
    demarrerAudio();
    rejoindreSalon(code, nom.trim(), avatar);
  }
</script>

<section class="ecran accueil">
  <h1 class="titre-jeu"><span>Deux vérités</span><span>et un mensonge</span></h1>
  <p class="accroche">Chacun sur son téléphone. Trouve le mensonge, démasque l’auteur.</p>

  <div class="carte-papier">
    <h2 class="titre-bloc">Ton profil</h2>
    <label class="etiquette" for="pseudo">Pseudo</label>
    <input id="pseudo" class="saisie" type="text" maxlength="14" autocomplete="off" placeholder="Ton pseudo" bind:value={nom} />
    <div class="avatars" role="radiogroup" aria-label="Avatar">
      {#each AVATARS as a (a.id)}
        <button
          type="button"
          class="avatar-choix"
          class:choisi={avatar === a.id}
          role="radio"
          aria-checked={avatar === a.id}
          aria-label={a.nom}
          on:click={() => (avatar = a.id)}>{a.emoji}</button
        >
      {/each}
    </div>
  </div>

  {#if invite}
    <div class="carte-papier carte-invitation">
      <p class="invitation">Tu es invité dans le salon <strong class="code-inline">{code}</strong></p>
      <button class="bouton bouton-principal bouton-large" disabled={occupe} on:click={rejoindre}>
        {occupe ? 'Connexion…' : `Rejoindre le salon ${code}`}
      </button>
      <button class="bouton bouton-discret" on:click={() => (invite = false)}>Autre salon, ou créer le mien</button>
    </div>
  {:else}
    <div class="carte-papier">
      <h2 class="titre-bloc">Rejoindre un salon</h2>
      <label class="etiquette" for="code">Code à 4 lettres</label>
      <input
        id="code"
        class="saisie saisie-code"
        type="text"
        inputmode="text"
        autocapitalize="characters"
        autocomplete="off"
        maxlength="4"
        placeholder="ABCD"
        bind:value={code}
        on:input={saisirCode}
      />
      <button class="bouton bouton-secondaire bouton-large" disabled={occupe} on:click={rejoindre}>
        {occupe ? 'Connexion…' : 'Rejoindre'}
      </button>
    </div>

    <p class="separateur">ou</p>

    <button class="bouton bouton-principal bouton-large" disabled={occupe} on:click={creer}>
      {occupe ? 'Connexion…' : 'Créer un salon'}
    </button>
  {/if}

  {#if erreur}<p class="erreur" role="alert">{erreur}</p>{/if}

  <details class="regles">
    <summary>Comment jouer ?</summary>
    <ol>
      <li>Un joueur crée un salon et partage le code (ou le QR code). Les autres le rejoignent depuis leur téléphone.</li>
      <li>Chacun écrit en secret 3 affirmations sur lui : 2 vraies, 1 fausse.</li>
      <li>À chaque manche, une carte anonyme apparaît. Tout le monde vote en même temps.</li>
      <li>Trouve le mensonge, démasque l’auteur, ou les deux pour le combo. Un bon bluff rapporte aussi des points.</li>
    </ol>
  </details>
</section>
