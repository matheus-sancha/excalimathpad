import { registerSW } from 'virtual:pwa-register'
import type { AppUpdates } from './file/dialogs.ts'

/**
 * The web app's service worker (docs/spec-v1.md section 12, Offline PWA): registered at
 * launch, it precaches the app, so the next launch works offline. A new deploy waits
 * (`registerType: 'prompt'` in `vite.config.ts`) until the user takes it: `onReady` tells the
 * file chrome, which asks, and `reload` moves the page onto it. Nothing reloads unasked.
 * Imported only by `src/main.tsx`; in the dev server the registration does nothing.
 */
export function serviceWorkerUpdates(): AppUpdates {
  let ready = false
  const listeners = new Set<() => void>()
  const update = registerSW({
    onNeedRefresh() {
      ready = true
      listeners.forEach((listener) => listener())
    },
  })
  return {
    onReady(listener) {
      listeners.add(listener)
      if (ready) listener()
      return () => listeners.delete(listener)
    },
    reload: () => void update(true),
  }
}
