import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { browserFileAccess, browserLaunchedFiles, browserPictureSave } from './file/fileAccess.ts'
import { indexedDbFormulas, indexedDbRecovery } from './file/recovery.ts'
import { storagePanelMemory } from './panel/panelMemory.ts'
import { storagePreferencesMemory } from './canvas/preferences.ts'
import { storageLanguageMemory } from './canvas/language.ts'
import { storageSetupStore, type AssistantPorts } from './assistant/ports.ts'
import { serviceWorkerUpdates } from './pwa.ts'

/**
 * The web app's entry (docs/spec-v1.md section 12a, One source, two builds):
 * the browser's own file pickers (and a picture's Save picker, section 11a), IndexedDB recovery copy and My formulas beside it
 * (section 8a, My formulas), and per-browser panel, language and preferences memory
 * (section 8, Language, 0.5.0; Preferences), the service worker's updates and the files Windows opens
 * the installed app with (section 12).
 * The plugin's entry is `plugin/main.ts`, which gives App a vault.
 *
 * It is the one file of `src/` that names a request API (section 14, 0.7.0):
 * the Math assistant's `request` port is the browser's `fetch`, and a picture's
 * `ownFile` reads the app's own files with it (0.14.0). The
 * setup's store is one entry of the browser's storage beside the panel memory
 * (section 8, The setup card): it is
 * asked for on each call and not caught here, so a blocked or full storage
 * reaches the card as the store's error.
 */
const storage = () => {
  try {
    return window.localStorage
  } catch {
    return null
  }
}
const panelMemory = storagePanelMemory(storage)
const language = storageLanguageMemory(storage)
const preferences = storagePreferencesMemory(storage)
const assistant: AssistantPorts = {
  // No redirect is followed: a message goes to the address of the setup and to no other (section 12a, Data protection).
  request: (address, init) => window.fetch(address, { ...init, redirect: 'error' }),
  store: storageSetupStore(() => window.localStorage),
}
/**
 * One of the app's own files, read from its own address and nowhere else (section 12a, Data
 * protection: the web app loads its own files): KaTeX's faces for a picture (section 14, 0.14.0:
 * Export). Offline, the service worker answers it from the precache.
 */
const ownFile = async (address: string): Promise<Blob> => {
  const url = new URL(address, window.location.href)
  if (url.origin !== window.location.origin) throw new Error(`Not one of the app's own files: ${url.origin}`)
  const answer = await window.fetch(url)
  if (!answer.ok) throw new Error(`The app's file answered ${answer.status}`)
  return answer.blob()
}

createRoot(window.document.getElementById('root')!).render(
  <StrictMode>
    <App
      files={browserFileAccess()}
      recovery={indexedDbRecovery()}
      formulas={indexedDbFormulas()}
      panelMemory={panelMemory}
      language={language}
      preferences={preferences}
      assistant={assistant}
      updates={serviceWorkerUpdates()}
      launches={browserLaunchedFiles()}
      ownFile={ownFile}
      savePicture={browserPictureSave()}
    />
  </StrictMode>,
)
