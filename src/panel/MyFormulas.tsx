import type { MouseEvent } from 'react'
import { useWords } from '../text/words.ts'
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
}

/**
 * The pinned footer (section 8a, The Formulas tab, item 5), always in view under the list:
 * Save to my formulas, dimmed with its reason under it unless one titled math element is
 * selected; the question on a name already taken; a save's failure; then where the library is
 * kept, and Save as sheet… (#389), dimmed with its reason while My formulas is empty. Every button is a no-focus button, so an open line stays open (section 8, Sheet panel).
 */
export function FormulasFooter({ save, onSave, clash, onAnswer, failure, kept, onSaveSheet, hasEntries = false }: FormulasFooterProps) {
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
          {failure.kind === 'save' ? w.saveFailed(failure.title, failure.reason) : w.changeFailed(failure.title, failure.reason)}
        </p>
      )}
      <p className="sheet-formulas__kept">{kept === 'vault' ? w.keptVault : w.keptWeb}</p>
      {onSaveSheet && (
        <>
          <FooterButton label={w.saveSheet} dimmed={!hasEntries} onPress={hasEntries ? onSaveSheet : undefined} />
          {!hasEntries && <p className="sheet-formulas__reason">{w.saveSheetEmpty}</p>}
        </>
      )}
    </div>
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
