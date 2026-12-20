<script>
  import { reglage, ajouterBot, retirer, demarrer } from '../game/reseau.js';
  import { MIN_JOUEURS, MAX_JOUEURS, MODES, emojiAvatar } from '../game/commun.js';
  import QrCode from './QrCode.svelte';
  import Reactions from './Reactions.svelte';

  let copie = false;

  // L'instantané de la phase en cours, fourni par App (jamais vide tant que cet écran est affiché).
  export let v;
  $: estHote = v.hoteId === v.moi;
  $: hote = v.joueurs.find((j) => j.id === v.hoteId);
  $: lienSalon = `${location.origin}${location.pathname}?salon=${v.code}`;
  $: presents = v.joueurs.filter((j) => j.bot || j.connecte).length;
  $: manque = MIN_JOUEURS - presents;
  $: plein = v.joueurs.length >= MAX_JOUEURS;

  async function copier() {
    try {
      await navigator.clipboard.writeText(lienSalon);
      copie = true;
      setTimeout(() => (copie = false), 2000);
    } catch {
      window.prompt('Copie ce lien :', lienSalon);
    }
  }

  function partager() {
    if (navigator.share) {
      navigator.share({ title: 'Deux vérités, un mensonge', text: `Rejoins mon salon : ${v.code}`, url: lienSalon }).catch(() => {});
    } else {
      copier();
    }
  }
</script>

<section class="ecran salon">
  {#if v.message}<p class="bandeau">{v.message}</p>{/if}

  <div class="carte-papier carte-code">
    <p class="etiquette-code">Code du salon</p>
    <p class="code-salon" aria-label={`Code ${v.code.split('').join(' ')}`}>{v.code}</p>
    <QrCode texte={lienSalon} />
    <div class="boutons-ligne">
      <button class="bouton bouton-secondaire" on:click={copier}>{copie ? 'Copié ✔' : 'Copier le lien'}</button>
      <button class="bouton bouton-secondaire" on:click={partager}>Partager</button>
    </div>
    <p class="petit">Les autres tapent le code sur la page d’accueil, ou scannent le QR code.</p>
  </div>

  <div class="carte-papier">
    <h2 class="titre-bloc">Les joueurs ({v.joueurs.length}/{MAX_JOUEURS})</h2>
    <ul class="liste-joueurs">
      {#each v.joueurs as j (j.id)}
        <li class="jeton-joueur" class:hors-ligne={!j.bot && !j.connecte}>
          <span aria-hidden="true">{emojiAvatar(j.avatar)}</span>
          <span>{j.nom}{j.id === v.moi ? ' (toi)' : ''}</span>
          {#if j.id === v.hoteId}<span title="Hôte" aria-label="Hôte">👑</span>{/if}
          {#if j.bot}<span class="mini-etiquette">fictif</span>{/if}
          {#if !j.bot && !j.connecte}<span class="mini-etiquette">hors ligne</span>{/if}
          {#if estHote && j.id !== v.moi}
            <button class="retirer" on:click={() => retirer(j.id)} aria-label={`Retirer ${j.nom}`}>×</button>
          {/if}
        </li>
      {/each}
    </ul>
    {#if estHote && !plein}
      <button class="bouton bouton-discret" on:click={ajouterBot}>🤖 Ajouter un joueur fictif</button>
    {/if}
  </div>

  <div class="carte-papier">
    <h2 class="titre-bloc">Réglages {#if !estHote}<small class="lecture-seule">(choisis par {hote?.nom ?? 'l’hôte'})</small>{/if}</h2>

    <fieldset class="groupe">
      <legend>Mode de jeu</legend>
      {#each Object.entries(MODES) as [cle, mode]}
        <label class="option-radio">
          <input type="radio" name="mode" value={cle} checked={v.reglages.mode === cle} disabled={!estHote} on:change={() => reglage('mode', cle)} />
          <span><strong>{mode.nom}</strong><small>{mode.description}</small></span>
        </label>
      {/each}
    </fieldset>

    <fieldset class="groupe">
      <legend>Temps pour voter</legend>
      <div class="segments">
        {#each [0, 20, 30, 45] as s}
          <label class="segment">
            <input type="radio" name="minuteur" value={s} checked={v.reglages.minuteur === s} disabled={!estHote} on:change={() => reglage('minuteur', s)} />
            <span>{s === 0 ? 'Sans' : `${s} s`}</span>
          </label>
        {/each}
      </div>
    </fieldset>

    <label class="option-case">
      <input type="checkbox" checked={v.reglages.evenements} disabled={!estHote} on:change={(e) => reglage('evenements', e.currentTarget.checked)} />
      <span><strong>Événements surprise</strong><small>Le Sosie, l’Éclipse, le Corbeau : tout peut basculer jusqu’à la fin.</small></span>
    </label>
  </div>

  {#if estHote}
    <button class="bouton bouton-principal bouton-large" disabled={manque > 0} on:click={demarrer}>
      {manque > 0 ? `Il manque ${manque} joueur${manque > 1 ? 's' : ''}` : 'Lancer la partie'}
    </button>
  {:else}
    <p class="attente-hote">⏳ En attente que {hote?.nom ?? 'l’hôte'} lance la partie…</p>
  {/if}

  <Reactions />
</section>
