import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, onTestFinished } from 'vitest'
import App from '../App.tsx'
import { fakeFileAccess, fakeRecovery } from '../test/files.ts'
import { undoControls } from '../test/excalidraw.ts'
import { sampleSheet } from '../test/sheets.ts'
import { doubleClickLine } from '../test/gestures.ts'
import { resultsOf } from '../test/sheetView.ts'
import type { LanguageMemory, SheetLanguage } from './language.ts'
import { en } from '../text/en.ts'
import { ptBR } from '../text/ptBR.ts'
import { createMathAnchorElements } from './mathAnchor.ts'

/**
 * ☰ → Language (docs/spec-v1.md section 8, Language, 0.5.0), in the web home,
 * against the real Excalidraw component: the row sits just below Dark mode,
 * English is shown until a language is chosen, Português translates
 * Excalidraw's own text and, from 0.6.0, the app's chrome with it, at once,
 * and a choice is remembered per device. It is never the sheet's: no undo step, no dirty mark.
 * No key on the row reaches Excalidraw (section 14). The plugin's home is in
 * `plugin/test/tab.test.ts`.
 */

/** A language memory that starts at `language` and lists what it is told. */
function fakeLanguageMemory(language: SheetLanguage | null = null) {
  const told: SheetLanguage[] = []
  const memory: LanguageMemory & { told: SheetLanguage[] } = {
    told,
    rememberedLanguage: () => language,
    rememberLanguage: (next) => void told.push(next),
  }
  return memory
}

async function renderApp(props: Partial<Parameters<typeof App>[0]> = {}) {
  render(<App files={fakeFileAccess()} recovery={fakeRecovery()} {...props} />)
  await screen.findByTestId('file-name')
  await waitFor(() => expect(document.title).toMatch(/^(Untitled|Sem título)$/))
}

const openMenu = () => fireEvent.click(screen.getByTestId('main-menu-trigger'))
const languageSelect = () => screen.getByTestId<HTMLSelectElement>('language-select')
/** The rectangle tool: from the canary a button that carries its own title and `aria-pressed`. */
const rectangleTool = () => document.querySelector<HTMLElement>('[data-testid="toolbar-rectangle"]')!
const mathElements = () => screen.queryAllByRole('list', { name: 'Lines' })
/** The box the canvas fills, which carries the hint's texts for the stylesheet. */
const hintRoot = () => document.querySelector<HTMLElement>('.excalidraw')!.parentElement!
const ANCHOR = 'math-inputs'

/** Each ☰ entry's text, items and the Language row alike, in their order. */
function menuEntries(): string[] {
  return Array.from(
    document.querySelectorAll('.dropdown-menu .dropdown-menu-item__text, .dropdown-menu .language-row__label'),
    (entry) => (entry.textContent ?? '').trim(),
  )
}

async function choose(language: SheetLanguage) {
  await act(async () => {
    fireEvent.change(languageSelect(), { target: { value: language } })
  })
}

/** Waits for Excalidraw to have drawn its toolbar in `language`. */
async function shownIn(language: SheetLanguage) {
  const rectangle = language === 'pt-BR' ? /^Retângulo/ : /^Rectangle/
  await waitFor(() => expect(rectangleTool().title).toMatch(rectangle))
}

describe('☰ → Language (section 8, Language)', () => {
  it('is a row just below Dark mode and above Preferences, with English and Português (Brasil)', async () => {
    await renderApp()
    openMenu()
    const entries = menuEntries()
    const row = entries.indexOf('Language')
    expect(entries[row - 1]).toBe('Dark mode')
    // Preferences follows the row (section 8, The Excalidraw upgrade), then Canvas background,
    // a custom entry of Excalidraw's with no item text.
    expect(entries[row + 1]).toBe('Preferences')
    expect(screen.getByTestId('language-row').nextElementSibling?.nextElementSibling?.textContent).toMatch(
      /Canvas background/,
    )
    expect(Array.from(languageSelect().options, (option) => [option.value, option.textContent])).toEqual([
      ['en', 'English'],
      ['pt-BR', 'Português (Brasil)'],
    ])
  })

  it('is English until chosen, whatever the browser’s language', async () => {
    const languages = Object.getOwnPropertyDescriptor(Navigator.prototype, 'languages')!
    Object.defineProperty(Navigator.prototype, 'languages', { configurable: true, get: () => ['pt-BR', 'pt'] })
    Object.defineProperty(Navigator.prototype, 'language', { configurable: true, get: () => 'pt-BR' })
    onTestFinished(() => {
      Object.defineProperty(Navigator.prototype, 'languages', languages)
      delete (Navigator.prototype as { language?: string }).language
    })
    await renderApp({ language: fakeLanguageMemory() })
    await shownIn('en')
    openMenu()
    expect(languageSelect().value).toBe('en')
  })

  it('translates Excalidraw’s own text and the app’s chrome with it, at once, with ☰ still open (0.6.0), Export… in Print…’s place (0.14.0)', async () => {
    const memory = fakeLanguageMemory()
    await renderApp({ language: memory })
    const printLine = () => document.documentElement.style.getPropertyValue('--math-print-line')
    expect(screen.getByText(en.welcome.hint)).toBeInTheDocument()
    expect(printLine()).toBe(JSON.stringify("Use Export… from the app's menu"))
    openMenu()
    await choose('pt-BR')
    await shownIn('pt-BR')

    expect(memory.told).toEqual(['pt-BR'])
    // Excalidraw's own ☰ items and the app's, and the row's label, all in Portuguese, the menu still open.
    const entries = menuEntries()
    expect(entries).toContain('Modo escuro')
    expect(entries).toEqual(expect.arrayContaining(['Abrir…', 'Salvar', 'Salvar como…', 'Exportar…', 'Guia de cálculo', 'Idioma']))
    expect(entries).not.toEqual(expect.arrayContaining(['Open…']))
    expect(languageSelect().value).toBe('pt-BR')
    expect(screen.getByTestId('build-stamp').title).toBe('Esta versão')
    // The welcome hint, the window title, the name beside ☰ and the browser's Print line.
    expect(screen.getByText(ptBR.welcome.hint)).toBeInTheDocument()
    expect(screen.getByText(ptBR.welcome.menuHint)).toBeInTheDocument()
    expect(document.title).toBe('Sem título')
    expect(screen.getByTestId('file-name').textContent).toBe('Sem título')
    expect(printLine()).toBe(JSON.stringify('Use Exportar… no menu do app'))
    // More tools: the Cálculo heading and its two items.
    openMenu()
    await waitFor(() => expect(document.querySelector('[data-testid="language-select"]')).toBeNull())
    fireEvent.click(document.querySelector('.App-toolbar__extra-tools-trigger')!)
    await waitFor(() => expect(screen.getByRole('button', { name: /Adicionar cálculo/ })).toBeInTheDocument())
    expect(screen.getByRole('button', { name: /Adicionar cálculo/ }).title).toBe('Adicionar cálculo — M')
    expect(screen.getByRole('button', { name: /Configurações de cálculo/ })).toBeInTheDocument()
    expect(document.querySelector('.math-tools__heading')?.textContent).toBe('Cálculo')

    // And back to English, the same way.
    fireEvent.click(document.querySelector('.App-toolbar__extra-tools-trigger')!)
    openMenu()
    await choose('en')
    await shownIn('en')
    expect(menuEntries()).toEqual(expect.arrayContaining(['Open…', 'Save', 'Save as…', 'Export…', 'Math guide', 'Language']))
    expect(document.title).toBe('Untitled')
    expect(printLine()).toBe(JSON.stringify("Use Export… from the app's menu"))
  })

  it('words the canvas hint in the language shown, by mouse and by touch', async () => {
    await renderApp({ language: fakeLanguageMemory(), initialElements: sampleSheet() })
    await waitFor(() => expect(mathElements()).toHaveLength(2))
    const hint = (name: string) => hintRoot().style.getPropertyValue(name)
    expect(hint('--math-hint')).toBe(JSON.stringify('Double-click a line or press Enter to edit'))
    openMenu()
    await choose('pt-BR')
    await shownIn('pt-BR')
    expect(hint('--math-hint')).toBe(JSON.stringify('Clique duas vezes em uma linha ou pressione Enter para editar'))
    expect(hint('--math-hint-touch')).toBe(
      JSON.stringify('Toque duas vezes em uma linha, ou toque em Editar em Configurações de cálculo'),
    )
  })

  it('words the welcome hint for touch after a touch press, in both languages', async () => {
    await renderApp({ language: fakeLanguageMemory() })
    expect(screen.getByText(en.welcome.hint)).toBeInTheDocument()
    const canvas = document.querySelector('canvas.interactive')!
    fireEvent.pointerDown(canvas, { pointerType: 'touch', pointerId: 1, isPrimary: true })
    fireEvent.pointerUp(canvas, { pointerType: 'touch', pointerId: 1, isPrimary: true })
    expect(await screen.findByText('Tap More tools, then Add math, then tap the sheet')).toBeInTheDocument()
    openMenu()
    await choose('pt-BR')
    await shownIn('pt-BR')
    expect(screen.getByText('Toque em Mais ferramentas, depois em Adicionar cálculo, e então toque na folha')).toBeInTheDocument()
    // A mouse press brings back the keys' wording.
    fireEvent.pointerDown(canvas, { pointerType: 'mouse', pointerId: 2, isPrimary: true })
    fireEvent.pointerUp(canvas, { pointerType: 'mouse', pointerId: 2, isPrimary: true })
    expect(await screen.findByText(ptBR.welcome.hint)).toBeInTheDocument()
  })

  it('opens in the language last chosen, and back to English when it is chosen', async () => {
    const memory = fakeLanguageMemory('pt-BR')
    await renderApp({ language: memory })
    await shownIn('pt-BR')
    openMenu()
    expect(languageSelect().value).toBe('pt-BR')
    await choose('en')
    await shownIn('en')
    expect(memory.told).toEqual(['en'])
  })

  it('is no undo step and never makes the sheet dirty, and leaves the results as they are', async () => {
    await renderApp({ language: fakeLanguageMemory(), initialElements: sampleSheet() })
    await waitFor(() => expect(mathElements()).toHaveLength(2))
    const results = () => resultsOf(document)
    const before = results()
    const undo = undoControls(document)
    const couldUndo = undo.canUndo()

    openMenu()
    await choose('pt-BR')
    await shownIn('pt-BR')

    expect(document.title).toBe('Sem título')
    expect(screen.getByTestId('file-name').textContent).not.toMatch('●')
    expect(undo.canUndo()).toBe(couldUndo)
    expect(results()).toEqual(before)
  })

  it('passes no key to Excalidraw: Delete on the focused row doesn’t delete the selection (section 14)', async () => {
    await renderApp({ language: fakeLanguageMemory(), initialElements: sampleSheet() })
    await waitFor(() => expect(mathElements()).toHaveLength(2))
    const excalidraw = document.querySelector<HTMLElement>('.excalidraw')!
    fireEvent.keyDown(excalidraw, { key: 'a', code: 'KeyA', ctrlKey: true })
    await waitFor(() => expect(document.querySelector('[data-math-selection]')).not.toBeNull())
    openMenu()
    const select = languageSelect()
    select.focus()

    fireEvent.keyDown(select, { key: 'Delete', code: 'Delete' })
    fireEvent.keyDown(select, { key: 'r', code: 'KeyR' })
    fireEvent.keyDown(select, { key: 'm', code: 'KeyM' })

    expect(mathElements()).toHaveLength(2)
    expect(rectangleTool()).toHaveAttribute('aria-pressed', 'false')
    expect(document.querySelector('[data-math-placing]')).toBeNull()
    // The control: the same key on the canvas deletes the selected math.
    fireEvent.keyDown(excalidraw, { key: 'Delete', code: 'Delete' })
    await waitFor(() => expect(mathElements()).toHaveLength(0))
  })

  it('leaves an open line when ☰ is pressed, and redraws at once with the menu still open', async () => {
    await renderApp({ language: fakeLanguageMemory(), initialElements: sampleSheet() })
    await waitFor(() => expect(mathElements()).toHaveLength(2))
    doubleClickLine(ANCHOR, 0)
    const field = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'Line source' })

    // ☰ is a press on Excalidraw's UI: the line is left before anything is chosen.
    fireEvent.pointerDown(screen.getByTestId('main-menu-trigger'))
    openMenu()
    await waitFor(() => expect(field.isConnected).toBe(false))
    await choose('pt-BR')
    await shownIn('pt-BR')
    expect(menuEntries()).toContain('Modo escuro')
    expect(languageSelect()).toBeInTheDocument()
  })

  it('words the sheet’s errors in the language shown, at once, the results as they were (0.6.0)', async () => {
    const sheet = createMathAnchorElements([
      { id: 'math-errors', x: 100, y: 100, width: 420, height: 72, source: 'y = x * 2\nx = 2 m + 1 s' },
    ])
    await renderApp({ language: fakeLanguageMemory(), initialElements: sheet })
    await waitFor(() => expect(mathElements()).toHaveLength(1))
    const cells = () => Array.from(document.querySelectorAll('.math-element__result.is-error'), (cell) => cell.textContent)
    const tips = () => Array.from(document.querySelectorAll('.math-element__gutter[data-tip]'), (mark) => mark.getAttribute('data-tip'))
    await waitFor(() => expect(cells()).toEqual(['x is defined below', 'Units do not match']))
    expect(tips()).toEqual(['x is defined below', 'Units do not match'])

    openMenu()
    await choose('pt-BR')
    await shownIn('pt-BR')

    await waitFor(() => expect(cells()).toEqual(['x é definido abaixo', 'As unidades não correspondem']))
    expect(tips()).toEqual(['x é definido abaixo', 'As unidades não correspondem'])
  })
  it('opens the Guia de cálculo under Português, and a change of language changes the open guide (section 8, Math guide)', async () => {
    await renderApp({ language: fakeLanguageMemory('pt-BR') })
    await shownIn('pt-BR')
    openMenu()
    fireEvent.click(screen.getByTestId('math-guide-item'))
    const dialog = await screen.findByRole('dialog', { name: 'Guia de cálculo' })
    const contents = () => Array.from(dialog.querySelectorAll('.math-guide__body ol')[0].querySelectorAll('a'), (a) => a.textContent)
    expect(contents()).toHaveLength(20)
    expect(contents()[0]).toBe('Uma primeira folha')
    expect(dialog.querySelector('.math-guide__close')).toHaveAttribute('title', 'Fechar (Esc)')
    // Every link goes to a heading of the Portuguese guide, inside the dialog.
    for (const link of dialog.querySelectorAll('.math-guide__body a')) {
      expect(dialog.querySelector(`[id="math-guide-${link.getAttribute('href')!.slice(1)}"]`), link.textContent!).not.toBeNull()
    }
    // Excalidraw's language changes while the guide is open: it changes at once.
    const { showLanguage } = await import('../text/words.ts')
    onTestFinished(() => showLanguage('en'))
    act(() => showLanguage('en'))
    expect(await screen.findByRole('dialog', { name: 'Math guide' })).toBeTruthy()
    expect(contents()[0]).toBe('A first sheet')
  })
})
