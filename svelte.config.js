/** @type {import("@sveltejs/vite-plugin-svelte").SvelteConfig} */
export default {
  // Le code utilise la syntaxe classique de Svelte (on:click, $:), toujours supportée.
  // Svelte la signale comme "dépréciée" : on masque ces trois avertissements pour garder le terminal lisible.
  onwarn(warning, defaultHandler) {
    const ignores = ['legacy_mode_deprecated', 'event_directive_deprecated', 'class_directive_deprecated'];
    if (ignores.includes(warning.code)) return;
    defaultHandler(warning);
  },
};
