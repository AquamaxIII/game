<script>
  import { envoyerCarte, suivant } from '../game/reseau.js';
  import { FORMES, IDEES, DUREES } from '../game/commun.js';
  import { jouerEffet } from '../game/audio.js';
  import Chrono from './Chrono.svelte';

  let textes = ['', '', ''];
  let indexFausse = null;
  let indexCachee = null;
  let erreur = '';
  let edition = true;
  let idees = tirerIdees();

  // L'instantané de la phase en cours, fourni par App (jamais vide tant que cet écran est affiché).
  export let v;
  $: moi = v.joueurs.find((j) => j.id === v.moi);
  $: estHote = v.hoteId === v.moi;
  $: modeInconnue = v.reglages.mode === 'inconnue';
  $: confirme = Boolean(moi?.aCarte) && !edition;
  $: restants = v.joueurs.filter((j) => !j.bot && j.connecte && !j.aCarte).length;

  function tirerIdees() {
    return [...IDEES].sort(() => Math.random() - 0.5).slice(0, 3);
  }

  function valider() {
    const propres = textes.map((t) => t.trim());
    if (propres.some((t) => t.length < 3)) {
      erreur = 'Écris les trois affirmations (3 caractères minimum chacune).';
    } else if (new Set(propres.map((t) => t.toLowerCase())).size < 3) {
      erreur = 'Les trois affirmations doivent être différentes.';
    } else if (indexFausse === null) {
      erreur = 'Indique laquelle est fausse.';
    } else if (modeInconnue && indexCachee === null) {
      erreur = 'Choisis l’affirmation à cacher.';
    } else {
      erreur = '';
      envoyerCarte(textes, indexFausse, indexCachee);
      edition = false;
      jouerEffet('valide');
    }
  }
</script>

<section class="ecran ecriture">
  <Chrono
    echeance={v.echeance}
    duree={DUREES.ecriture}
    {restants}
    singulier="n’a pas fini d’écrire"
    pluriel="n’ont pas fini d’écrire"
    tout="Tout le monde a fini"
  />

  {#if confirme}
    <div class="carte-papier carte-confirmation">
      <p class="gros-emoji" aria-hidden="true">✅</p>
      <h2 class="titre-bloc">Ta carte est envoyée</h2>
      <p>On attend les autres joueurs. Tu peux encore la modifier tant que tout le monde n’a pas fini.</p>
      <button class="bouton bouton-secondaire" on:click={() => (edition = true)}>Modifier ma carte</button>
    </div>
    {#if estHote && restants > 0}
      <button class="bouton bouton-discret" on:click={suivant}>Lancer sans attendre les retardataires</button>
    {/if}
  {:else}
    <h2 class="titre-ecran">Écris tes 3 affirmations</h2>
    <p class="consigne">
      Deux vraies, une fausse. Un bon mensonge est crédible : si tout le monde le repère, tu ne marques rien.
    </p>

    <div class="champs">
      {#each [0, 1, 2] as i}
        <div class="champ couleur-{i}">
          <span class="forme" aria-hidden="true">{FORMES[i]}</span>
          <div class="champ-corps">
            <input
              class="saisie saisie-claire"
              type="text"
              maxlength="110"
              autocomplete="off"
              placeholder={idees[i]}
              aria-label={`Affirmation ${i + 1}`}
              bind:value={textes[i]}
            />
            <div class="choix-ligne">
              <label class="pastille-radio">
                <input type="radio" name="fausse" value={i} bind:group={indexFausse} />
                <span>🤥 C’est le mensonge</span>
              </label>
              {#if modeInconnue}
                <label class="pastille-radio">
                  <input type="radio" name="cachee" value={i} bind:group={indexCachee} />
                  <span>❓ La cacher</span>
                </label>
              {/if}
            </div>
          </div>
        </div>
      {/each}
    </div>

    <button class="bouton bouton-discret" on:click={() => (idees = tirerIdees())}>🎲 Autres idées</button>
    {#if modeInconnue}
      <p class="consigne">
        Mode « inconnue » : les autres verront seulement deux de tes affirmations. À toi de choisir celle que tu caches.
      </p>
    {/if}
    {#if erreur}<p class="erreur" role="alert">{erreur}</p>{/if}
    <button class="bouton bouton-principal bouton-large" on:click={valider}>Envoyer ma carte</button>
  {/if}
</section>
