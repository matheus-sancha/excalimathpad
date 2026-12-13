import type { MouseEvent } from 'react'
import { useWords } from '../text/words.ts'
import type { ImportChoice } from '../file/formulaStore.ts'
import type { SaveFailure, SaveState } from './myFormulas.ts'

export interface FormulasFooterProps {
  save: SaveState
  onSave: () => void
  clash: string | null
  onAnswer: (choice: 'replace' | 'keep') => void
  failure: SaveFailure | null
  /** Where the library is kept: this browser, or this vault's plugin settings. */
  kept: 'web' | 'vault'
  /** Save as sheet… (#389): unset, it isn't drawn; dimmed, with its reason, while My formulas is empty. */
  onSaveSheet?: () => void
  /** Whether My formulas holds an entry. */
  hasEntries?: boolean
  /** Add this sheet's formulas (#390): unset, it isn't drawn; dimmed, with its reason, without `canAddSheet`. */
  onAddSheet?: () => void
  /** Whether the open sheet has a titled math element. */
  canAddSheet?: boolean
  /** How many names the import waiting on its one question has already kept; null when none waits. */
  importClash?: number | null
  onAnswerImport?: (choice: ImportChoice) => void
}

/**
 * The pinned footer (section 8a, The Formulas tab, item 5), always in view under the list:
 * Save to my formulas, dimmed with its reason under it unless one titled math element is
 * selected; the question on a name already taken; a save's failure; then where the library is
 * kept, Save as sheet… (#389), dimmed with its reason while My formulas is empty, and Add this
 * sheet's formulas (#390) with its one question on names already kept. Every button is a no-focus button, so an open line stays open (section 8, Sheet panel).
 */
export function FormulasFooter({
  save,
  onSave,
  clash,
  onAnswer,
  failure,
  kept,
  onSaveSheet,
  hasEntries = false,
  onAddSheet,
  canAddSheet = false,
  importClash = null,
  onAnswerImport,
}: FormulasFooterProps) {
  const w = useWords().panel.formulas
  const on = save === 'ready'
  return (
    <div className="sheet-formulas__footer">
      <FooterButton label={w.save} dimmed={!on} onPress={on ? onSave : undefined} />
      {!on && <p className="sheet-formulas__reason">{save === 'untitled' ? w.saveUntitled : save === 'image' ? w.saveImage : w.saveSelect}</p>}
      {clash !== null && (
        <div className="sheet-formulas__clash" role="group" aria-label={w.taken(clash)}>
          <p className="sheet-formulas__question">{w.taken(clash)}</p>
          <FooterButton label={w.replace} onPress={() => onAnswer('replace')} />
          <FooterButton label={w.keepBoth} onPress={() => onAnswer('keep')} />
        </div>
      )}
      {failure && (
        <p className="sheet-formulas__problem" role="alert">
          {failure.kind === 'save'
            ? w.saveFailed(failure.title, failure.reason)
            : failure.kind === 'import'
              ? w.importFailed(failure.reason)
              : w.changeFailed(failure.title, failure.reason)}
        </p>
      )}
      <p className="sheet-formulas__kept">{kept === 'vault' ? w.keptVault : w.keptWeb}</p>
      {onSaveSheet && (
        <>
          <FooterButton label={w.saveSheet} dimmed={!hasEntries} onPress={hasEntries ? onSaveSheet : undefined} />
          {!hasEntries && <p className="sheet-formulas__reason">{w.saveSheetEmpty}</p>}
        </>
      )}
      {onAddSheet && <AddSheetButton onAddSheet={onAddSheet} canAddSheet={canAddSheet} />}
      {importClash !== null && (
        <div className="sheet-formulas__clash" role="group" aria-label={w.importTaken(importClash)}>
          <p className="sheet-formulas__question">{w.importTaken(importClash)}</p>
          <FooterButton label={w.replace} onPress={() => onAnswerImport?.('replace')} />
          <FooterButton label={w.keepBoth} onPress={() => onAnswerImport?.('keep')} />
          <FooterButton label={w.skip} onPress={() => onAnswerImport?.('skip')} />
        </div>
      )}
    </div>
  )
}

/**
 * Add this sheet's formulas (section 8a, My formulas, #390), in the footer and beside an empty
 * My formulas' sentence: dimmed, with its reason under it, while the open sheet has no titled
 * math element.
 */
export function AddSheetButton({ onAddSheet, canAddSheet }: { onAddSheet: () => void; canAddSheet: boolean }) {
  const w = useWords().panel.formulas
  return (
    <>
      <FooterButton label={w.addSheet} dimmed={!canAddSheet} onPress={canAddSheet ? onAddSheet : undefined} />
      {!canAddSheet && <p className="sheet-formulas__reason">{w.addSheetNone}</p>}
    </>
  )
}

function FooterButton({ label, dimmed = false, onPress }: { label: string; dimmed?: boolean; onPress?: () => void }) {
  return (
    <button
      type="button"
      className={`sheet-formulas__action${dimmed ? ' is-dimmed' : ''}`}
      aria-disabled={dimmed ? true : undefined}
      // A no-focus button (section 14): an open line keeps the keyboard.
      tabIndex={-1}
      onMouseDown={(event: MouseEvent) => event.preventDefault()}
      onClick={() => onPress?.()}
    >
      {label}
    </button>
  )
}
