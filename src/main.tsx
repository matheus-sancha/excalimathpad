import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { browserFileAccess, browserLaunchedFiles } from './file/fileAccess.ts'
import { indexedDbFormulas, indexedDbRecovery } from './file/recovery.ts'
import { storagePanelMemory } from './panel/panelMemory.ts'
import { storagePreferencesMemory } from './canvas/preferences.ts'
import { storageLanguageMemory } from './canvas/language.ts'
import { storageSetupStore, type AssistantPorts } from './assistant/ports.ts'
import { serviceWorkerUpdates } from './pwa.ts'

/**
 * The web app's entry (docs/spec-v1.md section 12a, One source, two builds):
 * the browser's own file pickers, IndexedDB recovery copy and My formulas beside it
 * (section 8a, My formulas), and per-browser panel, language and preferences memory
 * (section 8, Language, 0.5.0; Preferences), the service worker's updates and the files Windows opens
 * the installed app with (section 12).
 * The plugin's entry is `plugin/main.ts`, which gives App a vault.
 *
 * It is the one file of `src/` that names a request API (section 14, 0.7.0):
 * the Math assistant's `request` port is the browser's `fetch`, passed only
 * when the build-time switch is on. The setup's store is one entry of the
 * browser's storage beside the panel memory (section 8, The setup card): it is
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
  request: (address, init) => window.fetch(address, init),
  store: storageSetupStore(() => window.localStorage),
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
    />
  </StrictMode>,
)
