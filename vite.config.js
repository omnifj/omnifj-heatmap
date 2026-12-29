import { defineConfig } from 'vite'

// Relative base keeps the static build portable (root domain, GitHub Pages
// project sites, or any sub-directory).
export default defineConfig({
  base: './',
  build: {
    target: 'es2020',
    cssCodeSplit: false
  }
})
