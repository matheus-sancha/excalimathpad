import { readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { viteStaticCopy } from 'vite-plugin-static-copy'
import { defineConfig, type ViteUserConfig } from 'vitest/config'
import { buildStamp } from './buildStamp.ts'
import { featureDefines, featuresOn } from './featureSwitches.ts'
import { GUIDE_QUERY, GUIDE_TEXT_QUERY, guideAsBuilt, guideModule, guideTextModule } from './src/guide/markdown.ts'

/**
 * `docs/math-guide.md?guide`: the Math guide, turned into elements at build
 * time (docs/spec-v1.md section 8, Math guide). `esbuild.plugin.mjs` does the
 * same for the plugin. A release build leaves out the section of a feature whose switch is off
 * (section 12a, Releases).
 */
const mathGuide = (release: boolean): Plugin => ({
  name: 'excalimathpad-math-guide',
  enforce: 'pre',
  async load(id) {
    // `?text` is the guide's own text, for the Math assistant's model (section 14, 0.7.0).
    const query = id.endsWith(GUIDE_QUERY) ? GUIDE_QUERY : id.endsWith(GUIDE_TEXT_QUERY) ? GUIDE_TEXT_QUERY : null
    if (!query || !id.slice(0, -query.length).endsWith('.md')) return null
    const file = id.slice(0, -query.length)
    this.addWatchFile(file)
    const text = guideAsBuilt(await readFile(file, 'utf8'), featuresOn(process.env, release))
    return query === GUIDE_QUERY ? guideModule(text) : guideTextModule(text)
  },
})

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }

/**
 * The config for a command: `build` is a release build, so the unfinished features' switches are
 * off in it (`featureSwitches.ts`); the dev server and the tests (`serve`) have them on.
 * `vitest.probe.config.ts` merges the `serve` form.
 */
export function viteConfig({ command }: { command: 'build' | 'serve' }): ViteUserConfig {
  return {
    plugins: [
      mathGuide(command === 'build'),
      react(),
      // Excalidraw's drawing fonts, served from the app's own address (section 12, Fonts), so
      // nothing loads from Excalidraw's CDN; `index.html` points Excalidraw at them. The web
      // build only: the plugin's fonts are `data:` URLs (`esbuild.plugin.mjs`).
      viteStaticCopy({
        targets: [
          {
            src: 'node_modules/@excalidraw/excalidraw/dist/prod/fonts',
            dest: '.',
            // Without it the copy lands at dist/node_modules/@excalidraw/….
            rename: { stripBase: 5 },
          },
        ],
      }),
      // The service worker and the manifest (section 12, Offline PWA). `src/pwa.ts` registers it.
      VitePWA({
        // A new deploy waits to be asked for: an open sheet is never reloaded unasked.
        registerType: 'prompt',
        injectRegister: false,
        includeAssets: ['favicon.svg'],
        manifest: {
          name: 'Excalimathpad',
          short_name: 'Excalimathpad',
          description: 'Engineering calculations on an Excalidraw canvas.',
          start_url: './',
          scope: './',
          id: './',
          display: 'standalone',
          theme_color: '#ffffff',
          background_color: '#ffffff',
          // Chrome's install needs the 192 and 512 px PNGs (section 12, Icons); the maskable one
          // is the same mark on a full-bleed tile, for a system that crops it to its own shape.
          icons: [
            { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
            { src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml' },
          ],
          // A `.excalimathpad` opened from Windows, installed app only (section 12, Opening files):
          // `src/main.tsx` hands `launchQueue` to Open's route. A window per file: one sheet each
          // (`launch_type`, which vite-plugin-pwa's type doesn't list yet).
          file_handlers: [
            {
              action: './',
              accept: { 'application/vnd.excalimathpad+json': ['.excalimathpad'] },
              launch_type: 'multiple-clients',
            } as { action: string; accept: Record<string, string[]> },
          ],
        },
        workbox: {
          // The app, its fonts, the font-subset worker and its WASM chunk, the lazy KaTeX and
          // Plot chunks, KaTeX's woff2 and the formula figures. Not the 13 MB Xiaolai CJK font:
          // cached on first use, below.
          globPatterns: ['**/*.{js,css,html,svg,woff2}'],
          globIgnores: ['fonts/Xiaolai/**'],
          // The entry chunk is over workbox's 2 MiB default, which would leave it out unsaid.
          maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
          runtimeCaching: [
            {
              urlPattern: ({ sameOrigin, url }) => sameOrigin && url.pathname.includes('/fonts/Xiaolai/'),
              handler: 'CacheFirst',
              options: { cacheName: 'xiaolai-font', expiration: { maxEntries: 250 } },
            },
          ],
        },
      }),
    ],
    // Relative asset URLs, so `dist/` works from any static host and sub-path
    // (e.g. GitHub Pages at /excalimathpad/) without rebuilding.
    base: './',
    // math.js's help texts, read only by `help()`, which the engine disables
    // (docs/spec-v1.md section 14, M4e, Lighter plugin): one empty module in
    // their place, as `esbuild.plugin.mjs` does for the plugin.
    resolve: {
      alias: [
        {
          find: /^(?:\.\.?\/)+(?:expression\/)?embeddedDocs\/embeddedDocs\.js$/,
          replacement: fileURLToPath(new URL('./src/math/noHelpTexts.ts', import.meta.url)),
        },
      ],
    },
    // GitHub Actions sets GITHUB_SHA; a local build has none and reads `dev`.
    define: {
      __BUILD_STAMP__: JSON.stringify(buildStamp(process.env.GITHUB_SHA, new Date())),
      // Section 4, Unexpected failures: Copy details names the version.
      __APP_VERSION__: JSON.stringify(version),
      // Section 12a, Releases: an unfinished feature is off in a release build (#413).
      ...featureDefines(process.env, command === 'build'),
    },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      // The plugin's tests run against a hand-written fake of Obsidian's module
      // (docs/spec-v1.md section 12a, Tests); Obsidian itself isn't on npm.
      alias: { obsidian: fileURLToPath(new URL('./plugin/test/obsidian.ts', import.meta.url)) },
      css: false,
      // Excalidraw's ESM build imports JSON without import attributes, which
      // Node rejects; let Vite transform it instead of loading it natively.
      server: { deps: { inline: ['@excalidraw/excalidraw'] } },
    },
  }
}

// https://vite.dev/config/
export default defineConfig(viteConfig)
