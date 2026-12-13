import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FORMULA_ENTRIES, FORMULA_GROUPS, type FormulaEntry } from '../math/formulas.ts'
import { en } from '../text/en.ts'
import { showLanguage } from '../text/words.ts'
import { FormulasTab, type FormulaGroupMemory } from './FormulasTab.tsx'
import { sessionPanelMemory } from './panelMemory.ts'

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
    expect(memory.told).toEqual([['sectionProperties']])

    fireEvent.click(header(/^Stress/))
    fireEvent.click(header(/^Section properties/))
    expect(memory.told).toEqual([['sectionProperties'], ['sectionProperties', 'stress'], ['stress']])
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
        mine={<p>mine</p>}
        figure={(entry) => <p>figure of {entry.id}</p>}
        footer={<p>footer</p>}
      />,
    )
    fireEvent.click(row(/^Rectangle/))

    const tab = document.querySelector('.sheet-formulas')!
    expect(Array.from(tab.children, (child) => child.textContent!.slice(0, 18))).toEqual([
      '',
      'mine',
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
})
