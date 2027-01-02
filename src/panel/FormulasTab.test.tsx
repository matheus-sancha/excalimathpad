import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useLayoutEffect } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FORMULA_ENTRIES, FORMULA_GROUPS, type FormulaEntry } from '../math/formulas.ts'
import { en } from '../text/en.ts'
import { showLanguage } from '../text/words.ts'
import { FormulasTab, type FormulaGroupMemory } from './FormulasTab.tsx'
import { sessionPanelMemory } from './panelMemory.ts'
import { FormulasFooter, type FormulasFooterProps } from './MyFormulas.tsx'
import { useMyFormulas } from './myFormulas.ts'
import { listedFormulaStore, sessionFormulaStore, type FormulaStore } from '../file/formulaStore.ts'

/**
 * The Formulas tab (docs/spec-v1.md section 8a, The Formulas tab; Testing the
 * library, the tab): its seven groups folded at first, which groups are open
 * remembered through the memory and restored on the next mount, one open row
 * at a time and an opened row's contents in order. Its presses keeping an
 * open line are held in `App.test.tsx`; its layout in `scripts/panel-run.mjs`.
 */

afterEach(() => showLanguage('en'))

const rectangle = FORMULA_ENTRIES.find((entry) => entry.id === 'rectangle')!

/** A memory that lists what it is told. */
function fakeMemory(remembered: readonly string[] | null = null): FormulaGroupMemory & { told: string[][] } {
  const told: string[][] = []
  let groups = remembered
  return {
    told,
    rememberedFormulaGroups: () => groups,
    rememberFormulaGroups: (next) => {
      groups = [...next]
      told.push([...next])
    },
  }
}

/** A group's header, by its name and count: "Section properties 6". */
const header = (name: string | RegExp) => screen.getByRole('button', { name })
const headers = () => screen.getAllByRole('button', { expanded: false }).concat(screen.queryAllByRole('button', { expanded: true }))
const row = (name: RegExp) => screen.getByRole('button', { name })
const groupNames = FORMULA_GROUPS.map((id) => en.formulas.groups[id])
/** How many built-in entries a group holds, as its header counts them. */
const inGroup = (id: string) => FORMULA_ENTRIES.filter((entry) => entry.group === id).length

describe('the Formulas tab (section 8a)', () => {
  it('shows the filter, then the seven groups in order, each with its count, folded when it first opens', () => {
    render(<FormulasTab memory={fakeMemory()} />)

    expect(screen.getByRole('searchbox', { name: 'Filter formulas' })).toHaveAttribute('type', 'text')
    const sections = screen.getAllByRole('region')
    expect(sections.map((section) => section.getAttribute('aria-label'))).toEqual(groupNames)
    for (const section of sections) {
      const button = within(section).getByRole('button')
      expect(button).toHaveAttribute('aria-expanded', 'false')
      expect(within(section).queryByRole('list')).toBeNull()
    }
    expect(within(sections[0]).getByRole('button')).toHaveTextContent(`▸Section properties ${inGroup('sectionProperties')}`)
    expect(within(sections[1]).getByRole('button')).toHaveTextContent(`▸Stress ${inGroup('stress')}`)
  })

  it('opens a group to show its rows, each its name and description, and remembers the open groups', () => {
    const memory = fakeMemory()
    render(<FormulasTab memory={memory} />)

    fireEvent.click(header(/^Section properties/))
    expect(header(/^Section properties/)).toHaveAttribute('aria-expanded', 'true')
    const rectangleRow = row(/^Rectangle/)
    expect(rectangleRow).toHaveTextContent(
      'RectangleArea, second moment of area and section modulus of a solid rectangle',
    )
    expect(rectangleRow).toHaveAttribute('aria-expanded', 'false')
    // My formulas starts open, so it is remembered open with them.
    expect(memory.told).toEqual([['mine', 'sectionProperties']])

    fireEvent.click(header(/^Stress/))
    fireEvent.click(header(/^Section properties/))
    expect(memory.told).toEqual([['mine', 'sectionProperties'], ['mine', 'sectionProperties', 'stress'], ['mine', 'stress']])
    expect(screen.queryByRole('button', { name: /^Rectangle/ })).toBeNull()
  })

  it('restores the remembered groups on the next mount, through the memory', () => {
    const memory = fakeMemory()
    const first = render(<FormulasTab memory={memory} />)
    fireEvent.click(header(/^Section properties/))
    fireEvent.click(header(/^Buckling/))
    first.unmount()

    render(<FormulasTab memory={memory} />)
    expect(header(/^Section properties/)).toHaveAttribute('aria-expanded', 'true')
    expect(header(/^Buckling/)).toHaveAttribute('aria-expanded', 'true')
    expect(header(/^Stress/)).toHaveAttribute('aria-expanded', 'false')
    expect(row(/^Rectangle/)).toBeInTheDocument()
  })

  it('restores them through the memory App is given when none is (the session’s)', () => {
    const memory = sessionPanelMemory()
    const first = render(<FormulasTab memory={memory} />)
    fireEvent.click(header(/^Fluid mechanics/))
    first.unmount()

    render(<FormulasTab memory={memory} />)
    expect(header(/^Fluid mechanics/)).toHaveAttribute('aria-expanded', 'true')
    expect(headers().filter((button) => button.getAttribute('aria-expanded') === 'true')).toHaveLength(1)
  })

  it('opens a row to show every result’s formula typeset in the entry’s order, the input names, the source, the figure, then Place on sheet', () => {
    render(<FormulasTab memory={fakeMemory(['sectionProperties'])} />)

    fireEvent.click(row(/^Rectangle/))
    expect(row(/^Rectangle/)).toHaveAttribute('aria-expanded', 'true')
    const opened = screen.getByRole('region', { name: 'Rectangle' })
    const parts = Array.from(opened.children, (child) => child.className.replace(/^sheet-formulas__/, '').split(' ')[0])
    expect(parts).toEqual(['formula', 'formula', 'formula', 'meta', 'meta', 'figure', 'place'])
    // The figure inline, in currentColor, labelled with the entry's names (section 8a, Figures).
    const figure = opened.querySelector('.sheet-formulas__figure svg')!
    expect(figure.getAttribute('stroke')).toBe('currentColor')
    expect(Array.from(figure.querySelectorAll('text'), (label) => label.getAttribute('data-name'))).toEqual(['I_r', 'b_r', 'h_r'])
    // One per row, by result name, each typeset by KaTeX as the block's line.
    const formulas = Array.from(opened.querySelectorAll('.sheet-formulas__formula'))
    expect(formulas.map((formula) => formula.getAttribute('data-name'))).toEqual(['A_r', 'I_r', 'W_r'])
    for (const formula of formulas) expect(formula.querySelector('.katex')).not.toBeNull()
    expect(formulas[1].querySelector('annotation')?.textContent).toBe('\\displaystyle {I}_{r} = \\frac{ {b}_{r}\\cdot{ {h}_{r}}^{3}}{12}')
    // The input names, typeset, then the source with its locator.
    const inputs = opened.querySelector('.sheet-formulas__inputs')!
    expect(inputs.textContent).toMatch(/^Inputs: /)
    expect(Array.from(inputs.querySelectorAll('[data-name]'), (name) => name.getAttribute('data-name'))).toEqual(['b_r', 'h_r'])
    expect(opened.querySelector('.sheet-formulas__source')).toHaveTextContent(
      'Source: Shigley, Mechanical Engineering Design, 11th ed., Table A-18',
    )
    expect(within(opened).getByRole('button', { name: 'Place on sheet' })).toBeInTheDocument()
  })

  it('keeps one row open at a time: opening a row closes the one that was open', () => {
    // Two more entries, in another group too, so a row elsewhere closes the first.
    const entries: FormulaEntry[] = [
      rectangle,
      { ...rectangle, id: 'second' },
      { ...rectangle, id: 'third', group: 'stress' },
    ]
    render(<FormulasTab memory={fakeMemory(['sectionProperties', 'stress'])} entries={entries} />)
    const opened = () => screen.getAllByRole('button', { expanded: true }).filter((button) => button.classList.contains('sheet-formulas__row'))

    fireEvent.click(row(/^Rectangle/))
    expect(opened().map((button) => button.textContent)).toEqual([expect.stringMatching(/^Rectangle/)])
    fireEvent.click(row(/^second/))
    expect(opened().map((button) => button.textContent)).toEqual(['second'])
    expect(screen.getAllByRole('region', { name: /./ }).filter((region) => region.classList.contains('sheet-formulas__opened'))).toHaveLength(1)
    fireEvent.click(row(/^third/))
    expect(opened().map((button) => button.textContent)).toEqual(['third'])
    // Its own press closes it.
    fireEvent.click(row(/^third/))
    expect(opened()).toEqual([])
  })

  it('closes an open row when its group folds', () => {
    render(<FormulasTab memory={fakeMemory(['sectionProperties'])} />)
    fireEvent.click(row(/^Rectangle/))
    fireEvent.click(header(/^Section properties/))
    fireEvent.click(header(/^Section properties/))

    expect(row(/^Rectangle/)).toHaveAttribute('aria-expanded', 'false')
  })

  it('draws Place on sheet dimmed, doing nothing, until it is given its action; then it hands over the entry', () => {
    const view = render(<FormulasTab memory={fakeMemory(['sectionProperties'])} />)
    fireEvent.click(row(/^Rectangle/))
    const place = screen.getByRole('button', { name: 'Place on sheet' })
    expect(place).toHaveAttribute('aria-disabled', 'true')
    // A no-focus button: out of the tab order, its press prevented.
    expect(place).toHaveAttribute('tabindex', '-1')
    expect(fireEvent.mouseDown(place)).toBe(false)
    fireEvent.click(place)

    const onPlace = vi.fn()
    view.rerender(<FormulasTab memory={fakeMemory(['sectionProperties'])} onPlace={onPlace} />)
    const live = screen.getByRole('button', { name: 'Place on sheet' })
    expect(live).not.toHaveAttribute('aria-disabled')
    fireEvent.click(live)
    expect(onPlace).toHaveBeenCalledExactlyOnceWith(rectangle)
  })

  it('fills its slots: My formulas above the groups, the figure after the source, the footer last', () => {
    render(
      <FormulasTab
        memory={fakeMemory(['sectionProperties'])}
        own={[]}
        figure={(entry) => <p>figure of {entry.id}</p>}
        footer={<p>footer</p>}
      />,
    )
    fireEvent.click(row(/^Rectangle/))

    const tab = document.querySelector('.sheet-formulas')!
    expect(Array.from(tab.children, (child) => child.textContent!.slice(0, 18))).toEqual([
      '',
      expect.stringContaining('My formulas'),
      ...groupNames.map((name) => expect.stringContaining(name.slice(0, 10))),
      'footer',
    ])
    const opened = screen.getByRole('region', { name: 'Rectangle' })
    expect(Array.from(opened.children).at(-2)).toHaveTextContent('figure of rectangle')
  })

  it('words the groups, the rows and the opened row in the language shown, and again on a change', () => {
    render(<FormulasTab memory={fakeMemory(['sectionProperties'])} />)
    fireEvent.click(row(/^Rectangle/))

    act(() => showLanguage('pt-BR'))
    expect(screen.getByRole('searchbox', { name: 'Filtrar fórmulas' })).toBeInTheDocument()
    expect(header(`Propriedades de seção ${inGroup('sectionProperties')}`)).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Retângulo' })).toBeInTheDocument()
    expect(document.querySelector('.sheet-formulas__inputs')!.textContent).toMatch(/^Entradas: /)
    // The citation is never translated.
    expect(document.querySelector('.sheet-formulas__source')).toHaveTextContent(
      'Fonte: Shigley, Mechanical Engineering Design, 11th ed., Table A-18',
    )
    expect(screen.getByRole('button', { name: 'Colocar na folha' })).toBeInTheDocument()
  })

  it('takes the keyboard in its filter, as any panel field does', () => {
    render(<FormulasTab memory={fakeMemory()} />)
    const filter = screen.getByRole<HTMLInputElement>('searchbox', { name: 'Filter formulas' })
    act(() => filter.focus())
    fireEvent.change(filter, { target: { value: 'inertia' } })

    expect(filter).toHaveFocus()
    expect(filter.value).toBe('inertia')
  })
  describe('the filter (section 8a, Search)', () => {
    const filter = () => screen.getByRole<HTMLInputElement>('searchbox', { name: 'Filter formulas' })
    const type = (text: string) => fireEvent.change(filter(), { target: { value: text } })

    it('shows every group with a match open, hides the rest, and changes no remembered folding', () => {
      const memory = fakeMemory(['stress'])
      render(<FormulasTab memory={memory} />)
      type('moment of inertia')

      expect(screen.getAllByRole('region').map((group) => group.getAttribute('aria-label'))).toEqual([
        'Section properties',
        'Energy and rotation',
      ])
      expect(header(/^Section properties/)).toHaveAttribute('aria-expanded', 'true')
      expect(header(/^Energy and rotation/)).toHaveAttribute('aria-expanded', 'true')
      expect(row(/^Rectangle/)).toHaveTextContent('keyword: moment of inertia')
      // A header pressed while filtering does nothing.
      fireEvent.click(header(/^Section properties/))
      expect(header(/^Section properties/)).toHaveAttribute('aria-expanded', 'true')

      type('')
      expect(screen.getAllByRole('region')).toHaveLength(FORMULA_GROUPS.length)
      expect(header(/^Section properties/)).toHaveAttribute('aria-expanded', 'false')
      expect(header(/^Stress/)).toHaveAttribute('aria-expanded', 'true')
      expect(memory.told).toEqual([])
    })

    it('shows no line for a name match, and says when nothing matches', () => {
      render(<FormulasTab memory={fakeMemory()} />)
      type('rectangle')
      expect(document.querySelector('.sheet-formulas__through')).toBeNull()
      expect(row(/^Rectangle/)).toBeInTheDocument()

      type('pump curve')
      expect(screen.queryAllByRole('region')).toHaveLength(0)
      expect(screen.getByText('No formula matches.')).toBeInTheDocument()
    })

    it('matches the other language and says so, in the language shown', () => {
      showLanguage('pt-BR')
      render(<FormulasTab memory={fakeMemory()} />)
      fireEvent.change(screen.getByRole('searchbox', { name: 'Filtrar fórmulas' }), { target: { value: 'rectangle' } })
      expect(row(/^Retângulo(?! vazado)/)).toHaveTextContent('English: Rectangle')
      expect(row(/^Retângulo vazado/)).toHaveTextContent('English: Hollow rectangle')
    })
  })

  describe('My formulas (section 8a, My formulas)', () => {
    const bolt = { title: 'Bolt preload', titleFormat: '', source: 'F_b = 20 kN\nk_b = 0.2\nd_b = 12 mm\nT_b = k_b * F_b * d_b\n# torque\n', formats: '' }
    const one = { title: 'Pump head', titleFormat: 'L', source: 'H_p = 12 m', formats: '' }

    it('comes first, open, each row its title and line count; opened, its lines as text, then Place on sheet dimmed until given its action', () => {
      render(<FormulasTab memory={fakeMemory()} own={[bolt, one]} />)
      const sections = screen.getAllByRole('region')
      expect(sections[0]).toHaveAttribute('aria-label', 'My formulas')
      expect(header(/^My formulas/)).toHaveAttribute('aria-expanded', 'true')
      expect(header(/^My formulas/)).toHaveTextContent('▾My formulas 2')
      expect(row(/^Bolt preload/)).toHaveTextContent('Bolt preload6 lines')
      expect(row(/^Pump head/)).toHaveTextContent('Pump head1 line')

      fireEvent.click(row(/^Bolt preload/))
      const opened = screen.getByRole('region', { name: 'Bolt preload' })
      expect(opened.querySelector('.sheet-formulas__lines')!.textContent).toBe(bolt.source)
      const place = within(opened).getByRole('button', { name: 'Place on sheet' })
      expect(place).toHaveAttribute('aria-disabled', 'true')
    })

    it('counts its grouped drawings in one grey line after its lines, before Place on sheet (#388)', () => {
      const drawn = { ...bolt, drawings: [1, 2].map((n) => ({ id: `d${n}`, type: 'rectangle', x: 0, y: 0 })) }
      render(<FormulasTab memory={fakeMemory()} own={[drawn, one]} />)
      fireEvent.click(row(/^Bolt preload/))
      const opened = screen.getByRole('region', { name: 'Bolt preload' })
      const count = opened.querySelector('.sheet-formulas__drawings')!
      expect(count).toHaveTextContent('With 2 drawings')
      expect(count.previousElementSibling).toHaveClass('sheet-formulas__lines')
      expect(count.nextElementSibling).toHaveTextContent('Place on sheet')
      fireEvent.click(row(/^Pump head/))
      expect(document.querySelector('.sheet-formulas__drawings')).toBeNull()
    })

    it('empty, has Add this sheet’s formulas beside its sentence (#390)', () => {
      const onAddSheet = vi.fn()
      render(<FormulasTab memory={fakeMemory()} own={[]} onAddSheet={onAddSheet} canAddSheet />)
      const sentence = screen.getByText('Select a titled math element and press Save to my formulas')
      expect(sentence.nextElementSibling).toHaveTextContent("Add this sheet's formulas")
      fireEvent.click(screen.getByRole('button', { name: "Add this sheet's formulas" }))
      expect(onAddSheet).toHaveBeenCalledOnce()
    })

    it('hands the entry to Place on sheet once given its action, a no-focus button', () => {
      const placed: unknown[] = []
      render(<FormulasTab memory={fakeMemory()} own={[bolt]} onPlaceOwn={(entry) => placed.push(entry)} />)
      fireEvent.click(row(/^Bolt preload/))
      const place = within(screen.getByRole('region', { name: 'Bolt preload' })).getByRole('button', { name: 'Place on sheet' })
      expect(place).not.toHaveAttribute('aria-disabled')
      expect(place).toHaveAttribute('tabindex', '-1')
      fireEvent.click(place)
      expect(placed).toEqual([bolt])
    })

    it('keeps one row open across own and built-in rows', () => {
      render(<FormulasTab memory={fakeMemory(['mine', 'sectionProperties'])} own={[bolt]} />)
      fireEvent.click(row(/^Bolt preload/))
      fireEvent.click(row(/^Rectangle/))
      expect(screen.queryByRole('region', { name: 'Bolt preload' })).toBeNull()
      expect(screen.getByRole('region', { name: 'Rectangle' })).toBeInTheDocument()
      fireEvent.click(row(/^Bolt preload/))
      expect(screen.queryByRole('region', { name: 'Rectangle' })).toBeNull()
    })

    it('folds like a group, remembered with the groups', () => {
      const memory = fakeMemory()
      const first = render(<FormulasTab memory={memory} own={[bolt]} />)
      fireEvent.click(header(/^My formulas/))
      expect(memory.told).toEqual([[]])
      expect(screen.queryByRole('button', { name: /^Bolt preload/ })).toBeNull()
      first.unmount()

      render(<FormulasTab memory={memory} own={[bolt]} />)
      expect(header(/^My formulas/)).toHaveAttribute('aria-expanded', 'false')
    })

    it('ends each row with ✎ Rename and 🗑 Remove, no-focus buttons, dimmed until given their actions', () => {
      const onRemoveOwn = vi.fn()
      const view = render(<FormulasTab memory={fakeMemory()} own={[bolt, one]} />)
      const remove = () => screen.getByRole('button', { name: 'Remove Bolt preload' })
      expect(screen.getByRole('button', { name: 'Rename Bolt preload' })).toHaveAttribute('aria-disabled', 'true')
      expect(remove()).toHaveAttribute('tabindex', '-1')
      expect(fireEvent.mouseDown(remove())).toBe(false)

      view.rerender(<FormulasTab memory={fakeMemory()} own={[bolt, one]} onRemoveOwn={onRemoveOwn} onRenameOwn={async () => true} />)
      fireEvent.click(remove())
      expect(onRemoveOwn).toHaveBeenCalledExactlyOnceWith(bolt)
    })

    it('renames in a typed field, refusing an empty name or one already taken; Esc keeps the name', async () => {
      const onRenameOwn = vi.fn(async () => true)
      render(<FormulasTab memory={fakeMemory()} own={[bolt, one]} onRenameOwn={onRenameOwn} onRemoveOwn={() => {}} />)
      fireEvent.click(screen.getByRole('button', { name: 'Rename Bolt preload' }))
      const field = screen.getByRole('textbox', { name: 'New name for Bolt preload' })
      expect(field).toHaveFocus()
      expect(field).toHaveAttribute('type', 'text')
      const rename = () => screen.getByRole('button', { name: 'Rename' })

      fireEvent.change(field, { target: { value: '  ' } })
      expect(screen.getByText('Give it a name')).toBeInTheDocument()
      expect(rename()).toBeDisabled()
      fireEvent.change(field, { target: { value: 'Pump head' } })
      expect(screen.getByText('Pump head is already in My formulas.')).toBeInTheDocument()
      fireEvent.keyDown(field, { key: 'Enter' })
      expect(onRenameOwn).not.toHaveBeenCalled()

      fireEvent.keyDown(field, { key: 'Escape' })
      expect(screen.queryByRole('textbox', { name: /^New name/ })).toBeNull()
      expect(row(/^Bolt preload/)).toBeInTheDocument()

      fireEvent.click(screen.getByRole('button', { name: 'Rename Bolt preload' }))
      fireEvent.change(screen.getByRole('textbox', { name: 'New name for Bolt preload' }), { target: { value: 'Bolt torque ' } })
      fireEvent.keyDown(screen.getByRole('textbox', { name: 'New name for Bolt preload' }), { key: 'Enter' })
      expect(onRenameOwn).toHaveBeenCalledExactlyOnceWith('Bolt preload', 'Bolt torque ')
      await waitFor(() => expect(screen.queryByRole('textbox', { name: /^New name/ })).toBeNull())
    })

    it('the filter finds an own row by its title or a word from its lines, My formulas open with a match', () => {
      const memory = fakeMemory()
      render(<FormulasTab memory={memory} own={[bolt, one]} />)
      fireEvent.click(header(/^My formulas/))
      const type = (value: string) => fireEvent.change(screen.getByRole('searchbox', { name: 'Filter formulas' }), { target: { value } })

      type('torque')
      expect(header(/^My formulas/)).toHaveAttribute('aria-expanded', 'true')
      expect(header(/^My formulas/)).toHaveTextContent('My formulas 1')
      expect(row(/^Bolt preload/)).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /^Pump head/ })).toBeNull()
      type('PUMP')
      expect(row(/^Pump head/)).toBeInTheDocument()
      type('zzz')
      expect(screen.queryByRole('region', { name: 'My formulas' })).toBeNull()
      expect(screen.getByText('No formula matches.')).toBeInTheDocument()

      // Its folding is left as it was: folded again once the filter is cleared.
      type('')
      expect(header(/^My formulas/)).toHaveAttribute('aria-expanded', 'false')
      expect(memory.told).toEqual([[]])
    })

    it('says how to fill it while empty', () => {
      render(<FormulasTab memory={fakeMemory()} own={[]} />)
      expect(screen.getByText('Select a titled math element and press Save to my formulas')).toBeInTheDocument()
    })
  })
})

describe('the pinned footer (section 8a, item 5)', () => {
  const footer = (props: Partial<FormulasFooterProps> = {}) => (
    <FormulasFooter save="ready" onSave={() => {}} clash={null} onAnswer={() => {}} failure={null} kept="web" {...props} />
  )
  const save = () => screen.getByRole('button', { name: 'Save to my formulas' })

  it('has Save on while one titled math element is selected, a no-focus button', () => {
    const onSave = vi.fn()
    render(footer({ onSave }))
    expect(save()).not.toHaveAttribute('aria-disabled')
    expect(save()).toHaveAttribute('tabindex', '-1')
    expect(fireEvent.mouseDown(save())).toBe(false)
    fireEvent.click(save())
    expect(onSave).toHaveBeenCalledOnce()
    expect(document.querySelector('.sheet-formulas__reason')).toBeNull()
  })

  it('ends with Save as sheet… after where it is kept, dimmed with its reason while My formulas is empty (#389)', () => {
    const onSaveSheet = vi.fn()
    const sheet = () => screen.getByRole('button', { name: 'Save as sheet…' })
    const view = render(footer({ onSaveSheet, hasEntries: false }))
    expect(sheet()).toHaveAttribute('aria-disabled', 'true')
    expect(sheet().previousElementSibling).toHaveTextContent('Kept in this browser')
    expect(sheet().nextElementSibling).toHaveTextContent('My formulas is empty')
    fireEvent.click(sheet())
    expect(onSaveSheet).not.toHaveBeenCalled()

    view.rerender(footer({ onSaveSheet, hasEntries: true }))
    expect(sheet()).not.toHaveAttribute('aria-disabled')
    expect(sheet()).toHaveAttribute('tabindex', '-1')
    fireEvent.click(sheet())
    expect(onSaveSheet).toHaveBeenCalledOnce()
    expect(screen.queryByText('My formulas is empty')).toBeNull()

    view.rerender(footer())
    expect(screen.queryByRole('button', { name: 'Save as sheet…' })).toBeNull()
  })

  it('ends with Add this sheet’s formulas, dimmed with its reason on a sheet with no titled element, and one question for every clash (#390)', () => {
    const onAddSheet = vi.fn()
    const onAnswerImport = vi.fn()
    const add = () => screen.getByRole('button', { name: "Add this sheet's formulas" })
    const view = render(footer({ onAddSheet, canAddSheet: false }))
    expect(add()).toHaveAttribute('aria-disabled', 'true')
    expect(add().nextElementSibling).toHaveTextContent('This sheet has no titled math element')
    fireEvent.click(add())
    expect(onAddSheet).not.toHaveBeenCalled()

    view.rerender(footer({ onAddSheet, canAddSheet: true, importClash: 3, onAnswerImport }))
    fireEvent.click(add())
    expect(onAddSheet).toHaveBeenCalledOnce()
    const question = screen.getByRole('group', { name: '3 of these formulas have names already in My formulas.' })
    expect(within(question).getAllByRole('button').map((button) => button.textContent)).toEqual(['Replace', 'Keep both', 'Skip'])
    for (const name of ['Replace', 'Keep both', 'Skip']) fireEvent.click(within(question).getByRole('button', { name }))
    expect(onAnswerImport.mock.calls).toEqual([['replace'], ['keep'], ['skip']])

    view.rerender(footer({ failure: { kind: 'import', title: '', reason: 'storage full' } }))
    expect(screen.getByRole('alert')).toHaveTextContent("Couldn't add this sheet's formulas: storage full")
  })

  it('dims Save with its reason under it otherwise', () => {
    const onSave = vi.fn()
    const view = render(footer({ save: 'untitled', onSave }))
    expect(save()).toHaveAttribute('aria-disabled', 'true')
    expect(save().nextElementSibling).toHaveTextContent('Give it a title first')
    fireEvent.click(save())

    view.rerender(footer({ save: 'none', onSave }))
    expect(save().nextElementSibling).toHaveTextContent('Select one titled math element to save it')
    fireEvent.click(save())

    // A group that holds an image (#388).
    view.rerender(footer({ save: 'image', onSave }))
    expect(save()).toHaveAttribute('aria-disabled', 'true')
    expect(save().nextElementSibling).toHaveTextContent("Images can't be saved; remove it from the group first")
    fireEvent.click(save())
    expect(onSave).not.toHaveBeenCalled()
  })

  it('says where the library is kept, in each home', () => {
    const view = render(footer())
    expect(document.querySelector('.sheet-formulas__kept')).toHaveTextContent('Kept in this browser')
    view.rerender(footer({ kept: 'vault' }))
    expect(document.querySelector('.sheet-formulas__kept')).toHaveTextContent("Kept in this vault's plugin settings")
  })

  it('asks once on a name already taken, and shows a failed save', () => {
    const onAnswer = vi.fn()
    render(footer({ clash: 'Bolt preload', onAnswer, failure: { kind: 'save', title: 'Pump head', reason: 'QuotaExceededError' } }))
    const question = screen.getByRole('group', { name: 'Bolt preload is already in My formulas.' })
    fireEvent.click(within(question).getByRole('button', { name: 'Replace' }))
    fireEvent.click(within(question).getByRole('button', { name: 'Keep both' }))
    expect(onAnswer.mock.calls).toEqual([['replace'], ['keep']])
    expect(screen.getByRole('alert')).toHaveTextContent("Couldn't save Pump head to My formulas: QuotaExceededError")
  })
})

describe('useMyFormulas (section 8a, My formulas)', () => {
  const entry = (title: string, source = 'a = 1') => ({ title, titleFormat: '', source, formats: '' })

  function Harness({ store }: { store: FormulaStore }) {
    const mine = useMyFormulas(store)
    return (
      <>
        <FormulasTab memory={fakeMemory()} own={mine.entries} />
        <button type="button" onClick={() => mine.save(entry('Bolt preload', 'F_b = 3 kN'))}>
          save bolt
        </button>
        <FormulasFooter save="ready" onSave={() => {}} clash={mine.clash} onAnswer={mine.answer} failure={mine.failure} kept="web" />
      </>
    )
  }
  const titles = () => Array.from(document.querySelectorAll('.sheet-formulas__mine .sheet-formulas__name'), (node) => node.textContent)

  it('lists the store, saves, and on a taken name Replace swaps it in place and Keep both adds "(2)"', async () => {
    const store = sessionFormulaStore()
    await store.save(entry('Bolt preload'))
    await store.save(entry('Pump head'))
    render(<Harness store={store} />)
    await screen.findByRole('button', { name: /^Pump head/ })

    fireEvent.click(screen.getByRole('button', { name: 'save bolt' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Replace' }))
    await waitFor(() => expect(screen.queryByRole('group')).toBeNull())
    expect((await store.list()).map(({ title, source }) => `${title}: ${source}`)).toEqual(['Bolt preload: F_b = 3 kN', 'Pump head: a = 1'])

    fireEvent.click(screen.getByRole('button', { name: 'save bolt' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Keep both' }))
    await waitFor(() => expect(titles()).toEqual(['Bolt preload', 'Pump head', 'Bolt preload (2)']))
    fireEvent.click(screen.getByRole('button', { name: 'save bolt' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Keep both' }))
    await waitFor(() => expect(titles()).toEqual(['Bolt preload', 'Pump head', 'Bolt preload (2)', 'Bolt preload (3)']))
  })

  it('renames, removes and restores through the store, the list following', async () => {
    const store = sessionFormulaStore()
    for (const title of ['A', 'B', 'C']) await store.save(entry(title))
    const probe: { mine?: ReturnType<typeof useMyFormulas> } = {}
    function Probe() {
      const mine = useMyFormulas(store)
      // Set in the commit that draws the list: an effect can run after `titles()` already shows it.
      useLayoutEffect(() => {
        probe.mine = mine
      })
      return <FormulasTab memory={fakeMemory()} own={mine.entries} />
    }
    const mine = () => probe.mine!
    render(<Probe />)
    await waitFor(() => expect(titles()).toEqual(['A', 'B', 'C']))

    expect(await act(() => mine().rename('A', 'C'))).toBe(false)
    expect(await act(() => mine().rename('A', ' Z '))).toBe(true)
    await waitFor(() => expect(titles()).toEqual(['Z', 'B', 'C']))
    const index = await act(() => mine().remove(entry('B')))
    expect(index).toBe(1)
    await waitFor(() => expect(titles()).toEqual(['Z', 'C']))
    await act(() => mine().restore(entry('B'), 1))
    await waitFor(() => expect(titles()).toEqual(['Z', 'B', 'C']))
  })

  it('shows a save that fails, and keeps the list as it was', async () => {
    const store = listedFormulaStore(
      async () => [],
      async () => {
        throw new Error('QuotaExceededError')
      },
    )
    render(<Harness store={store} />)
    fireEvent.click(screen.getByRole('button', { name: 'save bolt' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't save Bolt preload to My formulas: QuotaExceededError")
    expect(titles()).toEqual([])
  })
})
