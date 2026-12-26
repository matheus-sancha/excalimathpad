import type { AppState } from '@excalidraw/excalidraw/types'

/**
 * Excalidraw's preferences the app remembers (docs/spec-v1.md section 8,
 * Preferences; section 14, The Excalidraw upgrade: the preferences' memory):
 * nine of ☰ → Preferences' twelve, how pasted lines land, and whether the
 * style panel shows, per device and never in the file, as light or dark is. Toggle grid is the sheet file's (Excalidraw saves it with the
 * scene), and Zen mode and View mode are never remembered: off at every start.
 *
 * Excalidraw persists none of them for a host, so the app gives them at start
 * (`preferencesAppState`, merged into the canvas's initial state) and reads
 * them back from its state as they change (`readPreferences`). Each is where
 * the canary's own Preferences entry reads it: Tool lock is
 * `activeTool.locked`, Canvas & Shape properties is `stats.open`.
 */
export interface Preferences {
  /** Select on: Wrap (`contain`) or Overlap. */
  boxSelectionMode: AppState['boxSelectionMode']
  /** Input: Trackpad or Mouse (`auto` until one is chosen). */
  inputDevice: AppState['inputDevice']
  /** Tool lock (Q): a tool stays active after it is used. */
  toolLocked: boolean
  /** Snap to objects (Alt+S). */
  objectsSnapModeEnabled: boolean
  /** Minimap. */
  minimapEnabled: boolean
  /** Canvas & Shape properties (Alt+/): Excalidraw's stats panel. */
  statsOpen: boolean
  /** Arrow binding. */
  bindingPreference: AppState['bindingPreference']
  /** Snap to midpoints. */
  isMidpointSnappingEnabled: boolean
  /** Toolbar hints. */
  showHints: boolean
  /** Text of several lines pasted as one element per line: set from the paste's own toast, not from ☰. */
  splitOnPaste: boolean
  /** The style panel, shown or hidden by its palette button (`stylePanel.tsx`): the app's own, not in Excalidraw's state. */
  stylePanelOpen: boolean
}

/**
 * Where a home keeps the preferences: the plugin's `data.json` in a vault,
 * browser storage on the web (`storagePreferencesMemory`). The app knows only
 * this port, so the plugin's bundle names no browser storage.
 */
export interface PreferencesMemory {
  /** The preferences as last remembered; empty until one is. */
  rememberedPreferences(): Partial<Preferences>
  rememberPreferences(preferences: Preferences): void
}

/** The ten, as Excalidraw's state holds them now, and the app's own. */
export function readPreferences(appState: AppState, stylePanelOpen: boolean): Preferences {
  return {
    boxSelectionMode: appState.boxSelectionMode,
    inputDevice: appState.inputDevice,
    toolLocked: appState.activeTool.locked,
    objectsSnapModeEnabled: appState.objectsSnapModeEnabled,
    minimapEnabled: appState.minimapEnabled,
    statsOpen: appState.stats.open,
    bindingPreference: appState.bindingPreference,
    isMidpointSnappingEnabled: appState.isMidpointSnappingEnabled,
    showHints: appState.showHints,
    splitOnPaste: appState.splitOnPaste,
    stylePanelOpen,
  }
}

/**
 * The remembered preferences as initial app state, for those that are set.
 * `defaults` is the state they go into: Tool lock and the stats panel sit
 * inside objects Excalidraw gives in full.
 */
export function preferencesAppState(
  preferences: Partial<Preferences>,
  defaults: Pick<AppState, 'activeTool' | 'stats'>,
): Partial<AppState> {
  const { toolLocked, statsOpen, stylePanelOpen: _own, ...flat } = preferences
  return {
    ...flat,
    ...(toolLocked !== undefined && { activeTool: { ...defaults.activeTool, locked: toolLocked } }),
    ...(statsOpen !== undefined && { stats: { ...defaults.stats, open: statsOpen } }),
  }
}

export function samePreferences(a: Preferences, b: Preferences): boolean {
  return (Object.keys(a) as (keyof Preferences)[]).every((key) => a[key] === b[key])
}

const CHOICES: { [K in keyof Preferences]: readonly Preferences[K][] } = {
  boxSelectionMode: ['contain', 'overlap'],
  inputDevice: ['auto', 'mouse', 'trackpad'],
  toolLocked: [true, false],
  objectsSnapModeEnabled: [true, false],
  minimapEnabled: [true, false],
  statsOpen: [true, false],
  bindingPreference: ['enabled', 'disabled'],
  isMidpointSnappingEnabled: [true, false],
  showHints: [true, false],
  splitOnPaste: [true, false],
  stylePanelOpen: [true, false],
}

/**
 * The preferences in a stored value, a `data.json` or browser storage that
 * anything could have written: each kept only when it is one of its choices.
 */
export function cleanPreferences(value: unknown): Partial<Preferences> {
  if (typeof value !== 'object' || value === null) return {}
  const stored = value as Record<string, unknown>
  const clean: Record<string, unknown> = {}
  for (const [key, choices] of Object.entries(CHOICES)) {
    if ((choices as readonly unknown[]).includes(stored[key])) clean[key] = stored[key]
  }
  return clean
}

const KEY = 'excalimathpad.preferences'

/**
 * The web's memory, in a `Storage` (given browser storage by `src/main.tsx`).
 * Storage can be missing or throw (a private window, blocked site data): the
 * canvas then starts with Excalidraw's own defaults.
 */
export function storagePreferencesMemory(storage: () => Storage | null): PreferencesMemory {
  return {
    rememberedPreferences() {
      try {
        const value = storage()?.getItem(KEY)
        return value ? cleanPreferences(JSON.parse(value)) : {}
      } catch {
        return {}
      }
    },
    rememberPreferences(preferences) {
      try {
        storage()?.setItem(KEY, JSON.stringify(preferences))
      } catch {
        // Not remembered: the next start has Excalidraw's defaults.
      }
    },
  }
}
