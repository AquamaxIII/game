<script>
  import { etat, soumettreCarte } from '../game/store.js';
  import { FORMES, IDEES } from '../game/engine.js';

  let textes = ['', '', ''];
  let indexFausse = null;
  let indexCachee = null;
  let erreur = '';
  let idees = tirerIdees();

  $: modeInconnue = $etat.reglages.mode === 'inconnue';

  function tirerIdees() {
    return [...IDEES].sort(() => Math.random() - 0.5).slice(0, 3);
  }

  function valider() {
    erreur = soumettreCarte(textes, indexFausse, indexCachee) || '';
  }
</script>

<section class="ecran ecriture">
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
  <button class="bouton bouton-principal bouton-large" on:click={valider}>Valider ma carte</button>
</section>
