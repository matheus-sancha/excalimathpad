import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { evaluateSheet } from '../math/evaluate.ts'
import { showLanguage } from '../text/words.ts'
import { VariablesTab } from './SheetPanel.tsx'
import type { RenameElement } from './renameForm.ts'

/**
 * The Variables tab's rows for a symbol and a formula, as it draws them (docs/spec-v1.md section
 * 9a, Everywhere else, #405). What a row holds is `sheetPanel.test.ts`'s; its layout at 280 px,
 * a long formula under its name, is `scripts/panel-run.mjs`'s.
 */

afterEach(() => showLanguage('en'))

const SOURCE = 'symbols F in kN, d in mm, x\nA = pi * d^2 / 4\nsigma = F / A in MPa\nF = 10 kN'

function sheetOf(source: string): RenameElement[] {
  return [{ anchorId: 'calc', title: 'Bar', source, formats: '', lines: evaluateSheet([{ id: 'calc', source }]).get('calc')! }]
}

const row = (name: string | RegExp) => screen.getByRole('button', { name })

describe('the Variables tab’s symbol and formula rows (section 9a, Everywhere else)', () => {
  it('reads a symbol as "symbol" in a function’s shape, its declared unit typeset, or none', () => {
    render(<VariablesTab sheet={sheetOf(SOURCE)} onJump={vi.fn()} onRename={vi.fn()} />)

    const F = row('F: symbol kN')
    expect(F).toHaveClass('sheet-panel__row', 'is-symbol')
    expect(F.querySelector('.sheet-panel__value')).toHaveTextContent(/^symbol$/)
    expect(F.querySelector('.sheet-panel__unit .katex')).not.toBeNull()
    expect(F.querySelector('.sheet-panel__formula')).toBeNull()
    const x = row('x: symbol')
    expect(x.querySelector('.sheet-panel__unit')).toBeEmptyDOMElement()
    // Given a value below, it is listed again, with it.
    expect(row('F: 10 kN')).toHaveClass('is-value')
  })

  it('shows a formula typeset, with its unit beside it in the same box', () => {
    render(<VariablesTab sheet={sheetOf(SOURCE)} onJump={vi.fn()} onRename={vi.fn()} />)

    const sigma = row('sigma: 4 * F / (pi * d ^ 2) MPa')
    expect(sigma).toHaveClass('is-formula')
    const box = sigma.querySelector('.sheet-panel__formula')!
    expect(box.querySelector('.sheet-panel__value .katex .mfrac')).not.toBeNull()
    expect(box.querySelector('.sheet-panel__unit')).toHaveTextContent('MPa')
    // A formula that reads as its own equation is listed too, with the sheet's unit for its kind.
    expect(row('A: pi * d ^ 2 / 4 m^2').querySelector('.sheet-panel__formula .katex')).not.toBeNull()
  })

  it('keeps a pure formula’s unit column, empty, as a plain number’s row does', () => {
    render(<VariablesTab sheet={sheetOf('symbols x\ny = x + 1')} onJump={vi.fn()} onRename={vi.fn()} />)

    const box = row('y: 1 + x').querySelector('.sheet-panel__formula')!
    expect(box.querySelector('.sheet-panel__value .katex')).not.toBeNull()
    expect(box.querySelector('.sheet-panel__unit')).toBeEmptyDOMElement()
  })

  it('jumps to a symbol’s line and a formula’s, and ends each row in its ✎', () => {
    const onJump = vi.fn()
    render(<VariablesTab sheet={sheetOf(SOURCE)} onJump={onJump} onRename={vi.fn()} />)

    fireEvent.click(row('d: symbol mm'))
    expect(onJump).toHaveBeenLastCalledWith(expect.objectContaining({ anchorId: 'calc', line: 0 }))
    fireEvent.click(row(/^sigma: /))
    expect(onJump).toHaveBeenLastCalledWith(expect.objectContaining({ anchorId: 'calc', line: 2 }))
    expect(screen.getAllByRole('button', { name: /^Rename / }).map((button) => button.getAttribute('aria-label'))).toEqual([
      'Rename F',
      'Rename d',
      'Rename x',
      'Rename A',
      'Rename sigma',
      'Rename F',
    ])
  })

  it('reads "símbolo" in Português', () => {
    showLanguage('pt-BR')
    render(<VariablesTab sheet={sheetOf(SOURCE)} onJump={vi.fn()} onRename={vi.fn()} />)

    expect(row('F: símbolo kN').querySelector('.sheet-panel__value')).toHaveTextContent(/^símbolo$/)
    expect(row('x: símbolo')).toHaveClass('is-symbol')
    expect(row('sigma: 4 * F / (pi * d ^ 2) MPa')).toHaveClass('is-formula')
  })
})

describe('a symbol’s rename form (section 9a, Everywhere else)', () => {
  const pencil = (name: string, at = 0) => screen.getAllByRole('button', { name: `Rename ${name}` })[at]
  const form = () => document.querySelector('.sheet-rename')!
  const also = () => [...form().querySelectorAll('.sheet-rename__also')].map((line) => line.textContent)

  it('counts every line changed and says each later assignment it renames too', () => {
    const onRename = vi.fn()
    render(<VariablesTab sheet={sheetOf(SOURCE)} onJump={vi.fn()} onRename={onRename} />)

    fireEvent.click(pencil('F'))
    expect(form().querySelector('.sheet-rename__count')).toHaveTextContent('Changes 3 lines:')
    expect(also()).toEqual(['Also renames F = 10 kN (Bar, line 4).'])
    // The sentence stands under the count, above the list.
    expect(form().querySelector('.sheet-rename__count + .sheet-rename__also + .sheet-rename__lines')).not.toBeNull()

    fireEvent.change(screen.getByRole('textbox', { name: 'Rename F to' }), { target: { value: 'F_ax' } })
    fireEvent.click(screen.getByRole('button', { name: 'Rename' }))
    const { plan } = onRename.mock.calls[0][0]
    expect(plan.lines.map(({ line, text }: { line: number; text: string }) => [line, text])).toEqual([
      [0, 'symbols F_ax in kN, d in mm, x'],
      [2, 'sigma = F_ax / A in MPa'],
      [3, 'F_ax = 10 kN'],
    ])
    expect(plan.changes).toEqual([])
  })

  it('says it in Português', () => {
    showLanguage('pt-BR')
    render(<VariablesTab sheet={sheetOf(SOURCE)} onJump={vi.fn()} onRename={vi.fn()} />)

    fireEvent.click(screen.getAllByRole('button', { name: 'Renomear F' })[0])
    expect(form().querySelector('.sheet-rename__count')).toHaveTextContent('Altera 3 linhas:')
    expect(also()).toEqual(['Também renomeia F = 10 kN (Bar, linha 4).'])
  })

  it('a value’s row keeps today’s form: one assignment, and no such sentence', () => {
    render(<VariablesTab sheet={sheetOf(SOURCE)} onJump={vi.fn()} onRename={vi.fn()} />)

    fireEvent.click(pencil('F', 1))
    expect(form().querySelector('.sheet-rename__count')).toHaveTextContent('Changes 1 line:')
    expect(also()).toEqual([])
  })

  it('refuses a function’s name under the field, and is silent for a unit’s', async () => {
    render(<VariablesTab sheet={sheetOf(SOURCE)} onJump={vi.fn()} onRename={vi.fn()} />)

    fireEvent.click(pencil('x'))
    const field = screen.getByRole('textbox', { name: 'Rename x to' })
    fireEvent.change(field, { target: { value: 'sin' } })
    expect(await screen.findByRole('status')).toHaveTextContent("sin is a function and can't be a symbol")
    expect(screen.getByRole('button', { name: 'Rename' })).toBeDisabled()

    fireEvent.change(field, { target: { value: 'm' } })
    await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Rename' })).toBeEnabled())
    expect(screen.queryByRole('status')).toBeNull()
  })
})
