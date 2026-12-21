import { defineConfig } from 'vite'

// Keep the renderer and the Three.js maths/geometry library cacheable
// independently of the exhibit, its programme and the test fixtures.
export default defineConfig({
  // Resolve assets beneath the deployed project URL as well as at localhost.
  base: './',
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.endsWith('/three/build/three.core.js')) return 'three-core'
          if (id.includes('/three/build/')) return 'three-renderer'
        },
      },
    },
  },
})
