import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],

  // Keep the SDK independently cacheable while preserving synchronous session setup.
  build: {
    modulePreload: {
      // WebKit can retain a failed modulepreload across a reload. Let import()
      // fetch the route itself once, while still preloading its dependencies.
      resolveDependencies: (file, deps, { hostType }) =>
        hostType === "js" ? deps.filter(dep => dep !== file) : deps,
    },
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'supabase', test: /[\\/]node_modules[\\/]@supabase[\\/]/ },
          ],
        },
      },
    },
  },

  resolve: {
    alias: {
      '@': path.resolve(
        fileURLToPath(new URL('.', import.meta.url)),
        'src'
      ),
    },
  },
})