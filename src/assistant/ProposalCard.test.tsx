import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { DEFAULT_DISPLAY } from '../math/evaluate.ts'
import { en } from '../text/en.ts'
import { ptBR } from '../text/ptBR.ts'
import { showLanguage } from '../text/words.ts'
import { AssistantTab } from './AssistantTab.tsx'
import { applyChanges } from './check.ts'
import { createConversation } from './conversation.ts'
import { fakeRequest, type Sent } from './fixtures/load.ts'
import { newElementsOf } from './proposal.ts'
import type { ListingMap, MapEntry } from './listing.ts'
import { sessionSetupStore, type AssistantRequest } from './ports.ts'
import { setupText } from './setup.ts'
import type { AssistantSheet, JumpTarget, SheetNow } from './sheet.ts'
import type { ProposedChange } from './proposal.ts'
import type { NewElement } from '../canvas/insertElements.ts'

/**
 * A proposal's card in the chat (docs/spec-v1.md section 8, Proposals, While it arrives and The
 * card; section 14, 0.9.0), against the fake port and a fake sheet: the answer folds into one
 * card when it ends, its rows show the engine's results, a stopped answer has no card, the card
 * follows the sheet, and Insert and Apply write through the sheet and are read back from it.
 */
const w = en.assistant
const p = w.proposal
const KEY = 'sk-test-9f3c7e21d8b64a05-a1B2'
const HOST = 'api.anthropic.com'

/** The pump run's first element, as far as the fixtures read it: E1:4 is the design flow. */
const INPUTS = ['# Inputs', 'D = 102.3 mm', 'v_max = 3 m/s', 'Q_d = 30 L/s # design flow']
const map: ListingMap = new Map<string, MapEntry>([
  ['E1', { kind: 'element', anchorId: 'inputs', title: 'Inputs' }],
  ...INPUTS.map((text, line): [string, MapEntry] => [`E1:${line + 1}`, { kind: 'line', anchorId: 'inputs', line, text }]),
])

function nowWith(inputs: readonly string[], more: readonly string[] = []): SheetNow {
  return {
    listing: { kind: 'listing', text: 'unit system: SI with prefixes, Digits: 4\n', counts: { elements: 1, lines: inputs.length, texts: 0 }, map },
    elements: [{ name: 'Inputs', lines: inputs.length }],
    // Any anchors an Insert created, by id: the card reads "Inserted" from them.
    scene: { anchors: [{ id: 'inputs', source: inputs.join('\n') }, ...more.map((id) => ({ id, source: 'x = 1' }))], texts: [] },
    names: new Map([['inputs', 'Inputs']]),
    check: { blocks: [{ id: 'inputs', source: inputs.join('\n') }], settings: DEFAULT_DISPLAY },
  }
}

/** A fake sheet whose `now` can change, telling the tab as App does. */
function changingSheet() {
  let now = nowWith(INPUTS)
  let inputs: readonly string[] = INPUTS
  let more: readonly string[] = []
  const listeners = new Set<() => void>()
  const tell = () => {
    now = nowWith(inputs, more)
    for (const listener of listeners) listener()
  }
  const inserts: NewElement[][] = []
  const shown: (readonly string[])[] = []
  const applies: ProposedChange[][] = []
  const jumps: JumpTarget[] = []
  const sheet: AssistantSheet = {
    now: () => now,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    leaveLine: () => {},
    jump: (to) => jumps.push(to),
    // As App's: the new anchors are on the sheet, and their ids come back.
    insert: (elements) => {
      inserts.push([...elements])
      const ids = elements.map((_, i) => `new-${inserts.length}-${i}`)
      more = [...more, ...ids]
      tell()
      return Promise.resolve(ids)
    },
    show: (ids) => shown.push(ids),
    // As App's: the changes that fit are written to the one element, and where each landed comes back.
    apply: (changes) => {
      applies.push([...changes])
      const { writes, applied } = applyChanges([{ id: 'inputs', source: inputs.join('\n') }], changes)
      if (writes.length > 0) inputs = writes[0].source.split('\n')
      tell()
      return applied
    },
  }
  const change = (next: readonly string[]) =>
    act(() => {
      inputs = next
      tell()
    })
  /** An undo or a delete: these anchors are gone. */
  const remove = (ids: readonly string[]) =>
    act(() => {
      more = more.filter((id) => !ids.includes(id))
      tell()
    })
  return { sheet, change, remove, inserts, shown, applies, jumps, inputs: () => inputs }
}

function draw(request: AssistantRequest) {
  const store = sessionSetupStore()
  store.write(setupText({ provider: 'anthropic', address: 'https://api.anthropic.com', model: 'claude-sonnet-5-5', key: KEY, hosts: [HOST] }))
  const changing = changingSheet()
  render(<AssistantTab ports={{ request, store }} conversation={createConversation()} sheet={changing.sheet} />)
  return changing
}

const field = () => screen.getByRole<HTMLTextAreaElement>('textbox', { name: w.placeholder })
const answer = () => screen.getAllByTestId('assistant-answer').at(-1)!
const ended = () => waitFor(() => expect(answer().dataset.state).not.toMatch(/waiting|arriving/))
/** The Send is over: its answer ended, and a repair turn, if one was made, too. */
const settled = () => waitFor(() => expect(screen.getByRole('button', { name: w.send })).toBeInTheDocument())
const card = () => screen.getByTestId('assistant-proposal')

async function ask() {
  fireEvent.change(field(), { target: { value: 'Use 25 L/s and add a velocity check' } })
  fireEvent.keyDown(field(), { key: 'Enter' })
  await ended()
}

/** A request that sends `first`, then waits until it is aborted. */
function hanging(first: string) {
  const sent: Sent[] = []
  const request: AssistantRequest = (address, init) => {
    sent.push({ address, ...init })
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        const data = JSON.stringify({ type: 'content_block_delta', delta: { type: 'text_delta', text: first } })
        controller.enqueue(new TextEncoder().encode(`event: content_block_delta\ndata: ${data}\n\n`))
        init.signal.addEventListener('abort', () => controller.error(init.signal.reason))
      },
    })
    return Promise.resolve({ status: 200, headers: { get: () => null }, body })
  }
  return { request, sent }
}

afterEach(() => showLanguage('en'))

describe('a proposal’s card (section 8, The card)', () => {
  it('folds the answer’s marked blocks into one card where the first stood, the prose kept', async () => {
    draw(fakeRequest('messages/proposal-both.http').request)
    await ask()
    expect(card()).toHaveTextContent(p.heading(1, 1, 2))
    expect(answer()).toHaveTextContent('I changed the design flow and added a check of the velocity limit.')
    // The blocks are the card's, not suggested lines.
    expect(within(answer()).queryByTestId('assistant-code')).toBeNull()
    expect(within(answer()).queryByText(w.notRun)).toBeNull()
  })

  it('shows each change as before and after, with the engine’s results, and each element by its title and line count', async () => {
    draw(fakeRequest('messages/proposal-both.http').request)
    await ask()
    const change = within(card()).getByTestId('proposal-change')
    expect(change).toHaveTextContent(en.panel.line('Inputs', 4))
    expect(change).toHaveTextContent('- Q_d = 30 L/s # design flow')
    expect(change).toHaveTextContent('+ Q_d = 25 L/s # design flow')
    const element = within(card()).getByTestId('proposal-element')
    expect(element).toHaveTextContent(p.elementRow('Velocity check', 2))
    // Pressed, it opens to its lines as source with their results, run after the sheet as it is
    // now: Q_d is still 30 L/s there, since the change isn't applied.
    fireEvent.click(within(element).getByRole('button'))
    expect(element).toHaveTextContent('v_d = Q_d / (pi D^2 / 4) in m/s')
    expect(element).toHaveTextContent('= 3.65 m / s')
    expect(element).toHaveTextContent('= false')
  })

  it('draws Apply, Apply all and Insert ready, and no button takes the keyboard', async () => {
    draw(fakeRequest('messages/proposal-both.http').request)
    await ask()
    await settled()
    for (const name of [p.applyAll(1, 0), p.apply(false)]) expect(within(card()).getByRole('button', { name })).toBeEnabled()
    for (const button of within(card()).getAllByRole('button')) expect(button).toHaveAttribute('tabindex', '-1')
    expect(within(card()).getByRole('button', { name: p.insertAll(0) })).toBeEnabled()
  })

  it('counts the lines the engine refused on Insert’s button and marks the element', async () => {
    // The repair turn's answer is refused as the first was.
    draw(fakeRequest('messages/proposal-refused.http').request)
    await ask()
    await settled()
    expect(within(card()).getByRole('button', { name: p.insertAll(7) })).toBeEnabled()
    expect(within(card()).getByLabelText(en.tools.errors(7))).toBeInTheDocument()
  })

  it('is worded in Português when the app shows it', async () => {
    showLanguage('pt-BR')
    draw(fakeRequest('messages/proposal-both.http').request)
    fireEvent.change(screen.getByRole('textbox', { name: ptBR.assistant.placeholder }), { target: { value: 'Use 25 L/s' } })
    fireEvent.keyDown(screen.getByRole('textbox', { name: ptBR.assistant.placeholder }), { key: 'Enter' })
    await ended()
    expect(card()).toHaveTextContent(ptBR.assistant.proposal.heading(1, 1, 2))
    expect(card()).toHaveTextContent(ptBR.assistant.proposal.changes)
    expect(card()).toHaveTextContent(ptBR.assistant.proposal.elements)
  })
})

describe('while it arrives, and when it stops (section 8, While it arrives)', () => {
  const partial = ['I changed the design flow.', '', 'Change [E1:4]:', '```', 'Q_d = 25 L/s # design flow', '```', ''].join('\n')

  it('shows a marked block as plain source under its mark, then a stopped answer has no card', async () => {
    const { request } = hanging(partial)
    draw(request)
    fireEvent.change(field(), { target: { value: 'Use 25 L/s' } })
    fireEvent.keyDown(field(), { key: 'Enter' })
    await waitFor(() => expect(within(answer()).getByTestId('assistant-code-marked')).toHaveTextContent('Q_d = 25 L/s'))
    // The mark stays as written above it, its label a chip as every label is.
    expect(answer()).toHaveTextContent(`Change ${en.panel.line('Inputs', 4)}:`)
    expect(within(answer()).queryByText(w.notRun)).toBeNull()
    fireEvent.keyDown(field(), { key: 'Escape' })
    await ended()
    expect(answer().dataset.state).toBe('stopped')
    expect(screen.queryByTestId('assistant-proposal')).toBeNull()
    // Its blocks stay source with Copy.
    expect(within(answer()).getByTestId('assistant-code')).toHaveTextContent('Q_d = 25 L/s')
    expect(within(answer()).getByRole('button', { name: w.copy })).toBeInTheDocument()
  })
})

describe('the check follows the sheet (section 14, 0.9.0)', () => {
  it('runs again when the sheet changes: a line that changed since the answer doesn’t fit', async () => {
    const { change } = draw(fakeRequest('messages/proposal-change.http').request)
    await ask()
    expect(within(card()).getByTestId('proposal-change').dataset.fits).toBe('true')
    change(['# Inputs', 'D = 102.3 mm', 'v_max = 3 m/s', 'Q_d = 28 L/s # design flow'])
    await waitFor(() => expect(within(card()).getByTestId('proposal-change').dataset.fits).toBe('false'))
    expect(card()).toHaveTextContent(p.notFit)
    // An undo brings the line back, and it fits again.
    change(INPUTS)
    await waitFor(() => expect(within(card()).getByTestId('proposal-change').dataset.fits).toBe('true'))
  })
})

describe('the repair turn, in the list (section 8, Proposals, The check; section 13)', () => {
  /** The refused proposal first, then a repair request from `second`. */
  function refusedThen(second: AssistantRequest) {
    const first = fakeRequest('messages/proposal-refused.http')
    let calls = 0
    const request: AssistantRequest = (address, init) => (++calls === 1 ? first.request(address, init) : second(address, init))
    return request
  }

  it('says how many lines it fixes while it runs, under the first answer’s card, and Stop keeps that card', async () => {
    const repair = hanging('Title: Fixed')
    draw(refusedThen(repair.request))
    await ask()
    await waitFor(() => expect(answer()).toHaveTextContent(p.fixing(7)))
    expect(p.fixing(7)).toBe('Fixing 7 lines the engine refused…')
    expect(within(card()).getByRole('button', { name: p.insertAll(7) })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: w.stop }))
    await settled()
    expect(repair.sent[0].signal.aborted).toBe(true)
    expect(answer()).not.toHaveTextContent(p.fixing(7))
    expect(answer()).not.toHaveTextContent(w.stopped)
    expect(within(card()).getByRole('button', { name: p.insertAll(7) })).toBeInTheDocument()
  })

  it('replaces the first answer with the second, whose card is drawn', async () => {
    draw(fakeRequest(['messages/proposal-refused.http', 'messages/proposal-repair.http']).request)
    await ask()
    await settled()
    expect(screen.getAllByTestId('assistant-answer')).toHaveLength(1)
    expect(within(card()).getByRole('button', { name: p.insertAll(0) })).toBeInTheDocument()
    expect(answer()).toHaveTextContent('inline units and comments are not supported')
  })

  it('a failed repair keeps the first answer and its card, says so in section 13’s words, and has no Try again', async () => {
    draw(fakeRequest(['messages/proposal-refused.http', null]).request)
    await ask()
    await settled()
    expect(within(card()).getByRole('button', { name: p.insertAll(7) })).toBeInTheDocument()
    expect(within(answer()).getByRole('alert')).toHaveTextContent(w.noAnswer(HOST))
    expect(within(answer()).queryByRole('button', { name: w.tryAgain })).toBeNull()
    expect(within(answer()).queryByRole('button', { name: w.checkKey })).toBeNull()
  })

  it('is worded in Português when the app shows it', async () => {
    showLanguage('pt-BR')
    draw(refusedThen(hanging('Title: Fixed').request))
    const field = screen.getByRole('textbox', { name: ptBR.assistant.placeholder })
    fireEvent.change(field, { target: { value: 'Monte uma folha' } })
    fireEvent.keyDown(field, { key: 'Enter' })
    await waitFor(() => expect(answer()).toHaveTextContent('Corrigindo 7 linhas que o motor recusou…'))
    fireEvent.click(screen.getByRole('button', { name: ptBR.assistant.stop }))
    await waitFor(() => expect(screen.getByRole('button', { name: ptBR.assistant.send })).toBeInTheDocument())
  })
})

describe('Insert, and the card later (section 8, Insert and The card later)', () => {
  it('writes the new elements, each typed format clause moved into its stored format, and then reads Inserted', async () => {
    const { inserts, shown } = draw(fakeRequest('messages/proposal-both.http').request)
    await ask()
    await settled()
    fireEvent.click(within(card()).getByRole('button', { name: p.insertAll(0) }))
    await waitFor(() => expect(within(card()).getByTestId('proposal-inserted')).toHaveTextContent(p.inserted))
    expect(inserts).toHaveLength(1)
    expect(inserts[0].map(({ title }) => title)).toEqual(['Velocity check'])
    expect(within(card()).queryByRole('button', { name: p.insertAll(0) })).toBeNull()
    fireEvent.click(within(card()).getByRole('button', { name: p.showOnSheet }))
    expect(shown).toEqual([['new-1-0']])
  })

  it('offers Insert again once an undo or a delete removed all it created; with some left it stays Inserted', async () => {
    const { remove } = draw(fakeRequest('messages/proposal-elements.http').request)
    await ask()
    await settled()
    fireEvent.click(within(card()).getByRole('button', { name: /^Insert/ }))
    await waitFor(() => expect(within(card()).getByTestId('proposal-inserted')).toBeInTheDocument())
    remove(['new-1-0'])
    expect(within(card()).getByTestId('proposal-inserted')).toBeInTheDocument()
    remove(['new-1-1'])
    await waitFor(() => expect(within(card()).queryByTestId('proposal-inserted')).toBeNull())
    expect(within(card()).getByRole('button', { name: /^Insert/ })).toBeEnabled()
  })

  it('moves a typed format clause into the stored format, as a line commit does', () => {
    expect(newElementsOf([{ title: 'Inputs', lines: ['rho = 998 kg/m^3 @yellow # check at its source', '# Pumps', 'Q = 30 L/s'] }])).toEqual([
      { title: 'Inputs', source: 'rho = 998 kg/m^3 # check at its source\n# Pumps\nQ = 30 L/s', formats: '@yellow\n\n' },
    ])
  })

  it('is dimmed while the answer is being repaired', async () => {
    let calls = 0
    const first = fakeRequest('messages/proposal-refused.http')
    const repair = hanging('Title: Fixed')
    draw((address, init) => (++calls === 1 ? first.request(address, init) : repair.request(address, init)))
    await ask()
    await waitFor(() => expect(answer()).toHaveTextContent(p.fixing(7)))
    expect(within(card()).getByRole('button', { name: p.insertAll(7) })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: w.stop }))
    await settled()
    expect(within(card()).getByRole('button', { name: p.insertAll(7) })).toBeEnabled()
  })
})

describe('Apply, and the card later (section 8, Apply and The card later)', () => {
  const VELOCITY = ['v = Q_d / (pi D^2 / 4) in m/s', 'fast = v > 3.5 m/s', 'u = Q_d > 27 L/s ? 1 m : 1 s', 'len = u + 1 m']

  it('writes the one change, then reads Applied with Show on sheet, the chip’s jump to its first line', async () => {
    const { applies, jumps, inputs } = draw(fakeRequest('messages/proposal-change.http').request)
    await ask()
    await settled()
    fireEvent.click(within(card()).getByRole('button', { name: p.apply(false) }))
    expect(applies).toHaveLength(1)
    expect(applies[0].map(({ label, lines }) => [label, lines])).toEqual([['E1:4', ['Q_d = 25 L/s # design flow']]])
    expect(inputs()[3]).toBe('Q_d = 25 L/s # design flow')
    const row = within(card()).getByTestId('proposal-change')
    await waitFor(() => expect(row.dataset.state).toBe('applied'))
    expect(within(row).getByTestId('proposal-applied')).toHaveTextContent(p.applied)
    expect(within(card()).queryByRole('button', { name: p.apply(false) })).toBeNull()
    expect(within(card()).queryByRole('button', { name: p.applyAll(1, 0) })).toBeNull()
    fireEvent.click(within(row).getByRole('button', { name: p.showOnSheet }))
    expect(jumps).toEqual([{ id: 'inputs', line: 3 }])
  })

  it('offers Apply again once an undo brought the old line back', async () => {
    const { change } = draw(fakeRequest('messages/proposal-change.http').request)
    await ask()
    await settled()
    fireEvent.click(within(card()).getByRole('button', { name: p.apply(false) }))
    await waitFor(() => expect(within(card()).getByTestId('proposal-change').dataset.state).toBe('applied'))
    change(INPUTS)
    await waitFor(() => expect(within(card()).getByTestId('proposal-change').dataset.state).toBe('fits'))
    expect(within(card()).getByRole('button', { name: p.apply(false) })).toBeEnabled()
  })

  it('Apply all writes every change that fits, through one call', async () => {
    const { applies } = draw(fakeRequest('messages/proposal-change.http').request)
    await ask()
    await settled()
    fireEvent.click(within(card()).getByRole('button', { name: p.applyAll(1, 0) }))
    expect(applies).toEqual([[expect.objectContaining({ label: 'E1:4' })]])
    await waitFor(() => expect(within(card()).getByTestId('proposal-change').dataset.state).toBe('applied'))
  })

  it('says how many results below the change alone changes, and opens to each before and after; a break reads in amber', async () => {
    const { change } = draw(fakeRequest('messages/proposal-change.http').request)
    await ask()
    await settled()
    change([...INPUTS, ...VELOCITY])
    const toggle = await within(card()).findByRole('button', { name: p.breaksBelow(1) })
    expect(toggle).toHaveClass('is-broken')
    fireEvent.click(toggle)
    const below = within(card()).getByTestId('proposal-below')
    expect(below).toHaveTextContent(en.panel.line('Inputs', 5))
    expect(below).toHaveTextContent('v = Q_d / (pi D^2 / 4) in m/s')
    expect(below).toHaveTextContent('- = 3.65 m / s')
    expect(below).toHaveTextContent('+ = 3.042 m / s')
    // Without the line that breaks, it counts the results that change.
    change([...INPUTS, ...VELOCITY.slice(0, 3)])
    expect(await within(card()).findByRole('button', { name: p.changesBelow(3) })).not.toHaveClass('is-broken')
  })

  it('a change that no longer fits keeps its lines with Copy-able source and has no Apply', async () => {
    const { change } = draw(fakeRequest('messages/proposal-change.http').request)
    await ask()
    await settled()
    change(['# Inputs', 'D = 102.3 mm', 'v_max = 3 m/s', 'Q_d = 28 L/s # design flow'])
    await waitFor(() => expect(within(card()).getByTestId('proposal-change').dataset.state).toBe('notFit'))
    expect(within(card()).queryByRole('button', { name: /^Apply/ })).toBeNull()
    expect(within(card()).getByTestId('proposal-change')).toHaveTextContent('Q_d = 25 L/s # design flow')
  })

  it('is worded in Português when the app shows it', async () => {
    showLanguage('pt-BR')
    draw(fakeRequest('messages/proposal-change.http').request)
    fireEvent.change(screen.getByRole('textbox', { name: ptBR.assistant.placeholder }), { target: { value: 'Use 25 L/s' } })
    fireEvent.keyDown(screen.getByRole('textbox', { name: ptBR.assistant.placeholder }), { key: 'Enter' })
    await ended()
    await waitFor(() => expect(screen.getByRole('button', { name: ptBR.assistant.send })).toBeInTheDocument())
    fireEvent.click(within(card()).getByRole('button', { name: ptBR.assistant.proposal.apply(false) }))
    await waitFor(() => expect(within(card()).getByTestId('proposal-applied')).toHaveTextContent(ptBR.assistant.proposal.applied))
  })
})
