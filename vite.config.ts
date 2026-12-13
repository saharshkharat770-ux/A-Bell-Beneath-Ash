import { defineConfig, type Plugin } from 'vite';
import { resolve } from 'path';

function crazyGamesSafeHtmlPlugin(): Plugin {
  return {
    name: 'crazygames-safe-html',
    enforce: 'post',
    transformIndexHtml(html, ctx) {
      // Only rewrite emitted production HTML (`vite build`), never `vite dev`
      if (!ctx?.bundle) return html;
      return html
        // Remove root-only non-Vite redirect block from compiled dist/index.html
        .replace(/<!--DEV_ROOT_REDIRECT_START-->[\s\S]*?<!--DEV_ROOT_REDIRECT_END-->/g, '')
        // Strip modulepreload links & crossorigin CORS attributes so opaque sandboxed iframes work cleanly
        .replace(/<link[^>]*rel="modulepreload"[^>]*>\s*/gi, '')
        .replace(/\s+crossorigin(?:="[^"]*")?/gi, '')
        // Convert IIFE bundle script tag from type="module" to standard defer script
        .replace(/<script\s+type="module"\s+src="([^"]+)"><\/script>/gi, '<script defer src="$1"></script>');
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [crazyGamesSafeHtmlPlugin()],
  resolve: {
    alias: {
      '@': resolve(import.meta.dirname, 'src')
    }
  },
  server: {
    port: 5173,
    strictPort: true,
    host: '127.0.0.1'
  },
  preview: {
    port: 4173,
    strictPort: true,
    host: '127.0.0.1'
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    target: 'es2022',
    chunkSizeWarningLimit: 3000,
    rollupOptions: {
      output: {
        format: 'iife',
        codeSplitting: false,
      }
    }
  }
});
