import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [svelte()],
  // Chemins relatifs : le site fonctionne à n'importe quelle adresse.
  base: './',
  // En développement (npm run dev), les connexions /ws vont vers le serveur local (npm run serveur).
  server: {
    proxy: {
      '/ws': { target: 'ws://localhost:8787', ws: true },
    },
  },
})
