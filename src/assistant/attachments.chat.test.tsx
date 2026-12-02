import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_DISPLAY } from '../math/evaluate.ts'
import { en } from '../text/en.ts'
import { ptBR } from '../text/ptBR.ts'
import { showLanguage } from '../text/words.ts'
import { AssistantTab } from './AssistantTab.tsx'
import { createConversation, type ObjectUrls } from './conversation.ts'
import { fakeRequest } from './fixtures/load.ts'
import { sessionSetupStore, type AssistantRequest } from './ports.ts'
import { setupText, type Setup } from './setup.ts'
import type { AssistantSheet, SheetNow } from './sheet.ts'

/**
 * Files in the Math assistant's tab (docs/spec-v1.md section 8, Attachments: Three ways in, The
 * chips, What goes, and when; section 13, Math assistant: Attachments; section 14, 0.10.0),
 * against a fake sheet and the fake port: the paperclip, a paste, a drop on the tab's body, the
 * chips, the refusals and "Goes with your message"; with the switch off, none of them.
 */
const w = en.assistant
const HOST = 'api.anthropic.com'

const now: SheetNow = {
  listing: { kind: 'listing', text: 'E1\n', counts: { elements: 2, lines: 5, texts: 1 }, map: new Map() },
  elements: [],
  scene: { anchors: [], texts: [] },
  names: new Map(),
  check: { blocks: [], settings: DEFAULT_DISPLAY },
}
const sheet: AssistantSheet = {
  now: () => now,
  subscribe: () => () => {},
  leaveLine: () => {},
  jump: () => {},
  insert: () => Promise.resolve([]),
  apply: () => [],
  show: () => {},
}

function urls() {
  const live = new Set<string>()
  let next = 0
  const made: ObjectUrls = {
    create: () => {
      const url = `blob:test/${++next}`
      live.add(url)
      return url
    },
    revoke: (url) => void live.delete(url),
  }
  return { live, made }
}

function draw({
  setup = {},
  saved = true,
  attachments = true,
  request = fakeRequest('messages/answer.http').request,
}: { setup?: Partial<Setup>; saved?: boolean; attachments?: boolean; request?: AssistantRequest } = {}) {
  const store = sessionSetupStore()
  if (saved) {
    store.write(setupText({ provider: 'anthropic', address: 'https://api.anthropic.com', model: 'claude-sonnet-5-5', key: 'sk-test-0000', hosts: [HOST], ...setup }))
  }
  const { live, made } = urls()
  const conversation = createConversation(Date.now, undefined, made)
  render(<AssistantTab ports={{ request, store }} conversation={conversation} sheet={sheet} attachments={attachments} />)
  return { conversation, live, store, tab: screen.getByTestId('assistant-tab') }
}

const png = (name = 'photo.png', size = 12_000) => new File([new Uint8Array(size)], name, { type: 'image/png' })
const pdf = (name = 'calc.pdf', size = 250_000) => new File([new Uint8Array(size)], name, { type: 'application/pdf' })
const picker = () => screen.getByTestId<HTMLInputElement>('assistant-picker')
const chips = () => screen.queryAllByTestId('assistant-file').map((chip) => chip.textContent)
const field = () => screen.getByRole<HTMLTextAreaElement>('textbox', { name: w.placeholder })
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 20)))

async function pick(...files: File[]) {
  fireEvent.change(picker(), { target: { files } })
  await settle()
}

/** A drop as the browser sends it: `dragenter`, `dragover`, then `drop`, each with the files. */
function drop(target: Element, files: readonly unknown[]) {
  const transfer = { files, types: ['Files'], items: [], getData: () => '' }
  const events = (['dragenter', 'dragover', 'drop'] as const).map((type) => {
    const event = new Event(type, { bubbles: true, cancelable: true })
    Object.defineProperty(event, 'dataTransfer', { value: transfer })
    return event
  })
  const heard = vi.fn()
  document.addEventListener('drop', heard)
  document.addEventListener('dragover', heard)
  act(() => {
    for (const event of events) target.dispatchEvent(event)
  })
  document.removeEventListener('drop', heard)
  document.removeEventListener('dragover', heard)
  return { over: events[1], drop: events[2], heardAbove: heard.mock.calls.length > 0 }
}

afterEach(() => {
  showLanguage('en')
  vi.restoreAllMocks()
})

describe('with the switch off: the second slice exactly', () => {
  it('has no paperclip, no input, no chips, and the tab takes no drop of its own', () => {
    const { tab, conversation } = draw({ attachments: false })
    expect(screen.queryByRole('button', { name: w.files.attach })).toBeNull()
    expect(tab.querySelector('input[type="file"]')).toBeNull()
    const dropped = drop(field(), [png()])
    expect(dropped.drop.defaultPrevented).toBe(false)
    expect(dropped.heardAbove).toBe(true)
    expect(conversation.state().attached).toEqual([])
  })

  it('the field takes no picture: a paste is left to the browser', () => {
    const { conversation } = draw({ attachments: false })
    const pasted = fireEvent.paste(field(), { clipboardData: { types: ['Files'], files: [png()] } })
    expect(pasted).toBe(true)
    expect(conversation.state().attached).toEqual([])
  })
})

describe('the paperclip', () => {
  it('clicks a hidden file input in the tab, of the five types, for several files; it never takes focus', () => {
    const { tab } = draw()
    const clicked = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {})
    const clip = screen.getByRole('button', { name: w.files.attach })
    expect(clip.tabIndex).toBe(-1)
    expect(clip.title).toBe('Attach a picture or a PDF')
    expect(fireEvent.mouseDown(clip)).toBe(false)
    fireEvent.click(clip)
    expect(clicked).toHaveBeenCalledOnce()
    expect(clicked.mock.contexts[0]).toBe(picker())
    expect(tab.contains(picker())).toBe(true)
    expect(picker()).toMatchObject({ type: 'file', multiple: true, hidden: true, accept: 'image/png,image/jpeg,image/webp,image/gif,application/pdf' })
  })

  it('attaches the files picked, each a chip with its number, name and size; a picture’s with its thumbnail', async () => {
    const { live } = draw()
    await pick(png('photo.png', 12_000), pdf('calc.pdf', 2_100_000))
    expect(chips()).toEqual(['1 · photo.png · 12 kB✕', '2 · calc.pdf · 2.1 MB✕'])
    const [picture, document] = screen.getAllByTestId('assistant-file')
    expect(picture.querySelector('img')?.getAttribute('src')).toBe([...live][0])
    // A PDF shows its name and size only.
    expect(document.querySelector('img')).toBeNull()
    expect(picker().value).toBe('')
  })

  it('a press on a thumbnail shows the picture larger inside the tab; a press puts it away', async () => {
    const { tab } = draw()
    await pick(png())
    const thumb = screen.getByRole('button', { name: '1 · photo.png · 12 kB' })
    expect(fireEvent.mouseDown(thumb)).toBe(false)
    fireEvent.click(thumb)
    const view = within(tab).getByTestId('assistant-view')
    expect(view.querySelector('img')?.getAttribute('src')).toBe(thumb.querySelector('img')?.getAttribute('src'))
    fireEvent.click(view)
    expect(screen.queryByTestId('assistant-view')).toBeNull()
  })

  it('✕ removes a file before Send, and revokes its thumbnail; numbers never change', async () => {
    const { live } = draw()
    await pick(png('one.png'), png('two.png'))
    expect(live.size).toBe(2)
    const [first] = screen.getAllByRole('button', { name: w.files.remove })
    expect(first.tabIndex).toBe(-1)
    expect(fireEvent.mouseDown(first)).toBe(false)
    fireEvent.click(first)
    expect(chips()).toEqual(['2 · two.png · 12 kB✕'])
    expect(live.size).toBe(1)
    await pick(png('three.png'))
    expect(chips()).toEqual(['2 · two.png · 12 kB✕', '3 · three.png · 12 kB✕'])
  })

  it('says why a file is refused, and attaches the rest', async () => {
    draw()
    await pick(png('one.png'), new File(['x'], 'scan.tiff', { type: 'image/tiff' }), png('big.png', 8_200_000))
    expect(chips()).toEqual(['1 · one.png · 12 kB✕'])
    expect(screen.getAllByRole('alert').map((line) => line.textContent)).toEqual([
      "scan.tiff isn't a type the Math assistant takes: PNG, JPEG, WebP, GIF or PDF.",
    ])
    expect(screen.getByText('big.png is 8.2 MB, and a picture can be 5 MB at most.')).toBeInTheDocument()
    await pick(png('a.png'), png('b.png'), png('c.png'), png('d.png'))
    expect(chips()).toHaveLength(4)
    expect(screen.getByRole('alert')).toHaveTextContent('A message takes 4 files at most.')
  })

  it('a typed address refuses a PDF when it is attached, naming its host', async () => {
    draw({ setup: { provider: 'other', address: 'https://llm.example.com/v1', model: 'local', key: '', hosts: [] } })
    await pick(pdf())
    expect(chips()).toEqual([])
    expect(screen.getByRole('alert')).toHaveTextContent('llm.example.com takes no PDF here. Attach pictures of the pages instead.')
  })

  it('in Português, the chips, the refusals and the line above the field', async () => {
    showLanguage('pt-BR')
    draw()
    await pick(png('foto.png', 2_100_000), png('grande.png', 8_200_000))
    expect(chips()).toEqual(['1 · foto.png · 2,1 MB✕'])
    expect(screen.getByRole('alert')).toHaveTextContent('grande.png tem 8,2 MB, e uma imagem pode ter no máximo 5 MB.')
    expect(screen.getByRole('button', { name: ptBR.assistant.files.attach })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: ptBR.assistant.files.remove })).toBeInTheDocument()
    expect(screen.getByText(/^Vai com a sua mensagem:/)).toHaveTextContent('esta conversa e 1 arquivo (2,1 MB), para api.anthropic.com.')
  })
})

describe('"Goes with your message" and Send', () => {
  it('counts the files that will go, with their total size', async () => {
    draw()
    expect(screen.getByText(/^Goes with your message:/)).toHaveTextContent('the Math guide and this conversation, to api.anthropic.com.')
    await pick(png('one.png', 1_200_000), pdf('two.pdf', 2_200_000))
    expect(screen.getByText(/^Goes with your message:/)).toHaveTextContent(
      'Goes with your message: the sheet (2 math elements, 5 lines, 1 text), the Math guide, this conversation and 2 files (3.4 MB), to api.anthropic.com.',
    )
  })

  it('Send stays dimmed while the field is empty, even with files; sent, the files sit with the message and still go', async () => {
    const { conversation } = draw()
    await pick(png('one.png', 1_200_000))
    expect(screen.getByRole('button', { name: w.send })).toBeDisabled()
    fireEvent.change(field(), { target: { value: 'What is this?' } })
    fireEvent.click(screen.getByRole('button', { name: w.send }))
    await waitFor(() => expect(conversation.state().busy).toBe(false))
    const message = screen.getByTestId('assistant-message').parentElement!
    expect(within(message).getAllByTestId('assistant-file').map((chip) => chip.textContent)).toEqual([`1 · one.png · 1.2 MB${w.files.dontSend}`])
    // No ✕ after Send; the next file is number 2, and both go with the next message.
    expect(within(message).queryByRole('button', { name: w.files.remove })).toBeNull()
    await pick(png('two.png', 1_000_000))
    expect(chips()).toEqual([`1 · one.png · 1.2 MB${w.files.dontSend}`, '2 · two.png · 1.0 MB✕'])
    expect(screen.getByText(/^Goes with your message:/)).toHaveTextContent('this conversation and 2 files (2.2 MB)')
  })

  it('takes files while an answer arrives; they go with the next message', async () => {
    const request: AssistantRequest = (_address, init) =>
      Promise.resolve({
        status: 200,
        headers: { get: () => null },
        body: new ReadableStream<Uint8Array>({ start: (controller) => init.signal.addEventListener('abort', () => controller.error(init.signal.reason)) }),
      })
    const { conversation } = draw({ request })
    fireEvent.change(field(), { target: { value: 'Explain this sheet' } })
    fireEvent.keyDown(field(), { key: 'Enter' })
    expect(conversation.state().busy).toBe(true)
    await pick(png())
    expect(chips()).toEqual(['1 · photo.png · 12 kB✕'])
    expect(conversation.state().attached).toHaveLength(1)
  })

  it('New chat drops the files', async () => {
    const { conversation, live } = draw()
    await pick(png())
    fireEvent.change(field(), { target: { value: 'What is this?' } })
    fireEvent.click(screen.getByRole('button', { name: w.send }))
    await waitFor(() => expect(conversation.state().busy).toBe(false))
    await pick(png('next.png'))
    fireEvent.click(screen.getByRole('button', { name: w.newChat }))
    expect(chips()).toEqual([])
    expect(live.size).toBe(0)
  })
})

describe('a paste in the field', () => {
  it('attaches a picture with no plain text, named "Pasted picture"', async () => {
    const { conversation } = draw()
    const kept = fireEvent.paste(field(), { clipboardData: { types: ['Files'], files: [png('image.png', 14_386)] } })
    expect(kept).toBe(false)
    await settle()
    expect(chips()).toEqual(['1 · Pasted picture · 15 kB✕'])
    expect(conversation.state().draft).toBe('')
  })

  it('pastes plain text as text, even with a picture beside it', async () => {
    const { conversation } = draw()
    expect(fireEvent.paste(field(), { clipboardData: { types: ['text/plain', 'Files'], files: [png()] } })).toBe(true)
    await settle()
    expect(conversation.state().attached).toEqual([])
  })

  it('never attaches a PDF', async () => {
    const { conversation } = draw()
    expect(fireEvent.paste(field(), { clipboardData: { types: ['Files'], files: [pdf()] } })).toBe(true)
    await settle()
    expect(conversation.state().attached).toEqual([])
  })
})

describe('a drop on the tab’s body', () => {
  it('is prevented and stopped, and attaches the files, from anywhere in the tab', async () => {
    const { tab } = draw()
    const dropped = drop(screen.getByText(/^Goes with your message:/), [png(), pdf()])
    expect(dropped.over.defaultPrevented).toBe(true)
    expect(dropped.drop.defaultPrevented).toBe(true)
    expect(dropped.heardAbove).toBe(false)
    await settle()
    expect(chips()).toEqual(['1 · photo.png · 12 kB✕', '2 · calc.pdf · 0.3 MB✕'])
    expect(within(tab).queryByTestId('assistant-drop')).toBeNull()
  })

  it('shows its line while a file is dragged over the tab', () => {
    const { tab } = draw()
    const enter = (target: Element, type: 'dragenter' | 'dragleave') => {
      const event = new Event(type, { bubbles: true, cancelable: true })
      Object.defineProperty(event, 'dataTransfer', { value: { types: ['Files'], files: [] } })
      act(() => void target.dispatchEvent(event))
    }
    enter(tab, 'dragenter')
    expect(within(tab).getByTestId('assistant-drop')).toHaveTextContent('Drop a picture or a PDF here')
    // Into a child and back out of it: still over the tab.
    enter(field(), 'dragenter')
    enter(tab, 'dragleave')
    expect(within(tab).queryByTestId('assistant-drop')).not.toBeNull()
    enter(field(), 'dragleave')
    expect(within(tab).queryByTestId('assistant-drop')).toBeNull()
  })

  it('with no setup saved, is still kept off the canvas, and nothing happens', async () => {
    const { tab, conversation } = draw({ saved: false })
    const dropped = drop(tab, [png()])
    expect(dropped.drop.defaultPrevented).toBe(true)
    expect(dropped.heardAbove).toBe(false)
    await settle()
    expect(conversation.state().attached).toEqual([])
    expect(within(tab).queryByTestId('assistant-drop')).toBeNull()
  })

  it('takes a file another window made: never tested against this window’s File', async () => {
    const frame = document.createElement('iframe')
    document.body.append(frame)
    const OtherFile = (frame.contentWindow as unknown as { File: typeof File }).File
    const foreign = new OtherFile([new Uint8Array(83_456)], 'diagram.webp', { type: 'image/webp' })
    expect(foreign instanceof File).toBe(false)
    draw()
    drop(field(), [foreign])
    await settle()
    expect(chips()).toEqual(['1 · diagram.webp · 84 kB✕'])
    frame.remove()
  })
})

describe('after Send: what went, and a file taken off (#327)', () => {
  const sendText = async (conversation: ReturnType<typeof draw>['conversation'], text: string) => {
    fireEvent.change(field(), { target: { value: text } })
    fireEvent.click(screen.getByRole('button', { name: w.send }))
    await waitFor(() => expect(conversation.state().busy).toBe(false))
  }
  /** The base64 of a request's body, per file sent: what each request carried. */
  const carriedIn = (body: string | undefined) => (body ?? '').match(/"(?:data|url|file_data)":"[^"]*"/g)?.length ?? 0

  it('"Sent with this" counts the files and, opened, lists each by its name, its size and the name it was sent under', async () => {
    const { conversation } = draw()
    await pick(png('photo.png', 2_100_000), pdf('calc.pdf', 1_300_000))
    await sendText(conversation, 'What is this?')
    const sent = screen.getByRole('button', { name: /^Sent with this:/ })
    expect(sent).toHaveTextContent('Sent with this: 2 math elements, 5 lines, 1 text, 2 files (3.4 MB)')
    fireEvent.click(sent)
    expect(within(screen.getByTestId('assistant-sent-files')).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'photo.png, 2.1 MB, sent as file-1.png',
      'calc.pdf, 1.3 MB, sent as file-2.pdf',
    ])
  })

  it('a sent chip’s control takes the file out of later Sends and puts it back; the 40 MB counts what still goes', async () => {
    const fake = fakeRequest('messages/answer.http')
    const { conversation } = draw({ request: fake.request })
    await pick(png('one.png', 1_200_000))
    await sendText(conversation, 'What is this?')
    expect(carriedIn(fake.sent[0].body)).toBe(1)

    fireEvent.click(screen.getByRole('button', { name: w.files.dontSend }))
    const chip = screen.getByTestId('assistant-file')
    expect(chip).toHaveTextContent(`1 · one.png · 1.2 MB${w.files.notSent}${w.files.sendAgain}`)
    expect(screen.getByText(/^Goes with your message:/)).toHaveTextContent('the Math guide and this conversation, to api.anthropic.com.')
    expect(conversation.takeContext().conversation).toBe(0)
    await sendText(conversation, 'And now?')
    expect(carriedIn(fake.sent[1].body)).toBe(0)
    // Its own "Sent with this" counts no file.
    expect(screen.getAllByRole('button', { name: /^Sent with this:/ })[1]).toHaveTextContent('Sent with this: 2 math elements, 5 lines, 1 text')

    fireEvent.click(screen.getByRole('button', { name: w.files.sendAgain }))
    expect(screen.getAllByTestId('assistant-file')[0]).toHaveTextContent(`1 · one.png · 1.2 MB${w.files.dontSend}`)
    await sendText(conversation, 'Once more')
    expect(carriedIn(fake.sent[2].body)).toBe(1)
  })

  it('a file put back that would pass 40 MB is refused, with its numbers', async () => {
    const { conversation } = draw()
    await pick(pdf('a.pdf', 14_000_000), pdf('b.pdf', 14_000_000))
    fireEvent.change(field(), { target: { value: 'Read these' } })
    fireEvent.click(screen.getByRole('button', { name: w.send }))
    await waitFor(() => expect(conversation.state().busy).toBe(false), { timeout: 20_000 })
    fireEvent.click(screen.getAllByRole('button', { name: w.files.dontSend })[0])
    await pick(pdf('c.pdf', 14_000_000))
    expect(chips()).toHaveLength(3)
    fireEvent.click(screen.getByRole('button', { name: w.files.sendAgain }))
    expect(screen.getByRole('alert')).toHaveTextContent(w.files.conversationFull('a.pdf', 14_000_000, 40_000_000, 28_000_000))
    expect(screen.getAllByTestId('assistant-file')[0]).toHaveTextContent(w.files.notSent)
  })

  it('the first request to a host names the files its Send carries', async () => {
    draw({ setup: { hosts: [] } })
    await pick(png(), pdf())
    fireEvent.change(field(), { target: { value: 'What is this?' } })
    fireEvent.click(screen.getByRole('button', { name: w.send }))
    expect(screen.getByTestId('assistant-first-request')).toHaveTextContent(
      'Your message, the conversation, this whole sheet and 2 files go to api.anthropic.com.',
    )
  })

  it('a provider’s error on a Send that carried a picture is quoted, with the line that the model may not take pictures', async () => {
    const refusing: AssistantRequest = () =>
      Promise.resolve({
        status: 400,
        headers: { get: () => 'application/json' },
        body: new Response(JSON.stringify({ type: 'error', error: { type: 'invalid_request_error', message: 'Image input is not supported' } })).body,
      })
    const { conversation } = draw({ request: refusing })
    await pick(png())
    await sendText(conversation, 'What is this?')
    const answer = screen.getByTestId('assistant-answer')
    expect([...answer.querySelectorAll('.assistant-card__problem')].map((line) => line.textContent)).toEqual([
      'Anthropic said: "Image input is not supported"',
      w.files.noPictures,
    ])
    expect(within(answer).getByRole('button', { name: w.tryAgain })).toBeInTheDocument()
  })

  it('a PDF alone, or no file, adds no such line', async () => {
    const refusing: AssistantRequest = () =>
      Promise.resolve({
        status: 400,
        headers: { get: () => 'application/json' },
        body: new Response(JSON.stringify({ type: 'error', error: { type: 'invalid_request_error', message: 'The PDF is encrypted' } })).body,
      })
    const { conversation } = draw({ request: refusing })
    await pick(pdf())
    await sendText(conversation, 'Read this')
    expect(screen.getByTestId('assistant-answer')).not.toHaveTextContent(w.files.noPictures)
  })

  it('in Português, "Sent with this" with files and each file in it', async () => {
    showLanguage('pt-BR')
    const { conversation } = draw()
    await pick(png('foto.jpg', 2_100_000))
    fireEvent.change(screen.getByRole('textbox', { name: ptBR.assistant.placeholder }), { target: { value: 'O que é isto?' } })
    fireEvent.click(screen.getByRole('button', { name: ptBR.assistant.send }))
    await waitFor(() => expect(conversation.state().busy).toBe(false))
    const sent = screen.getByRole('button', { name: /^Enviado com esta mensagem:/ })
    expect(sent).toHaveTextContent('Enviado com esta mensagem: 2 blocos, 5 linhas, 1 texto, 1 arquivo (2,1 MB)')
    fireEvent.click(sent)
    expect(screen.getByTestId('assistant-sent-files')).toHaveTextContent('foto.jpg, 2,1 MB, enviado como file-1.png')
    expect(screen.getByRole('button', { name: ptBR.assistant.files.dontSend })).toBeInTheDocument()
  })
})

describe('the instructions, "Turn this into a sheet" and the card’s sentence (#328)', () => {
  const ready = () => screen.queryByRole('button', { name: w.files.ready })
  const systemOf = (body: string | undefined) => (JSON.parse(body!) as { system: { text: string }[] }).system[0].text

  it('the Files section goes only while the switch is on, and "Turning a file into a sheet" with it', async () => {
    for (const attachments of [true, false]) {
      const fake = fakeRequest('messages/answer.http')
      const { conversation } = draw({ attachments, request: fake.request })
      fireEvent.change(field(), { target: { value: 'Explain this sheet' } })
      fireEvent.click(screen.getByRole('button', { name: w.send }))
      await waitFor(() => expect(conversation.state().busy).toBe(false))
      const system = systemOf(fake.sent[0].body)
      expect(system.includes('\n\nFiles. A message may come with pictures or PDFs')).toBe(attachments)
      expect(system.includes('\n\nTurning a file into a sheet.')).toBe(attachments)
      expect(system.includes('where a message may come with files')).toBe(attachments)
      cleanup()
    }
  })

  it('shows only while a file is attached and the field is empty; it fills the field and sends nothing', async () => {
    const fake = fakeRequest('messages/answer.http')
    const { conversation } = draw({ request: fake.request })
    expect(ready()).toBeNull()
    await pick(pdf())
    expect(screen.getByRole('button', { name: w.send })).toBeDisabled()
    // Never takes the keyboard on its own press: it gives it to the field after.
    const press = fireEvent.mouseDown(ready()!)
    expect(press).toBe(false)
    fireEvent.click(ready()!)
    expect(field()).toHaveValue('Turn this into a sheet')
    expect(fake.sent).toHaveLength(0)
    expect(conversation.state().busy).toBe(false)
    // The field isn't empty now: the button goes, and Send is lit.
    expect(ready()).toBeNull()
    expect(screen.getByRole('button', { name: w.send })).toBeEnabled()
    // Emptied again, it comes back; with the file removed, it goes.
    fireEvent.change(field(), { target: { value: '  ' } })
    expect(ready()).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: w.files.remove }))
    expect(ready()).toBeNull()
  })

  it('is absent with the switch off, and in Português reads its own words', async () => {
    draw({ attachments: false })
    expect(ready()).toBeNull()
    cleanup()
    act(() => showLanguage('pt-BR'))
    draw()
    await pick(png())
    fireEvent.click(screen.getByRole('button', { name: 'Transforme isto em uma folha' }))
    expect(screen.getByRole('textbox', { name: ptBR.assistant.placeholder })).toHaveValue('Transforme isto em uma folha')
  })

  it('a proposal’s card names the files its Send carried, under its heading; a Send with none adds nothing', async () => {
    const fake = fakeRequest(Array<string>(6).fill('messages/proposal-elements.http'))
    const { conversation } = draw({ request: fake.request })
    fireEvent.change(field(), { target: { value: 'Draft a pump sheet' } })
    fireEvent.click(screen.getByRole('button', { name: w.send }))
    await waitFor(() => expect(conversation.state().busy).toBe(false))
    expect(screen.getByTestId('assistant-proposal')).toBeInTheDocument()
    expect(screen.queryByTestId('assistant-read-from')).toBeNull()

    await pick(pdf('calc.pdf'), png('photo.png'))
    fireEvent.click(ready()!)
    fireEvent.click(screen.getByRole('button', { name: w.send }))
    await waitFor(() => expect(conversation.state().busy).toBe(false))
    const cards = screen.getAllByTestId('assistant-proposal')
    expect(cards).toHaveLength(2)
    const sentence = within(cards[1]).getByTestId('assistant-read-from')
    expect(sentence).toHaveTextContent('Read from calc.pdf and photo.png. A scan or handwriting can be misread: check each value against the file.')
    // Right under the heading.
    expect(sentence.previousElementSibling).toHaveClass('assistant-proposal__heading')

    // A later Send carries the earlier files that still go, so its card names them too.
    fireEvent.change(field(), { target: { value: 'Again, please' } })
    fireEvent.click(screen.getByRole('button', { name: w.send }))
    await waitFor(() => expect(conversation.state().busy).toBe(false))
    const third = screen.getAllByTestId('assistant-proposal')[2]
    expect(within(third).getByTestId('assistant-read-from')).toHaveTextContent(/^Read from calc\.pdf and photo\.png\. /)
  })

  it('names two pasted pictures once: the names shown, each once', async () => {
    const { conversation } = draw({ request: fakeRequest(['messages/proposal-elements.http', 'messages/proposal-elements.http']).request })
    for (let i = 0; i < 2; i++) fireEvent.paste(field(), { clipboardData: { types: ['Files'], files: [png()] } })
    await settle()
    expect(chips()).toHaveLength(2)
    fireEvent.click(ready()!)
    fireEvent.click(screen.getByRole('button', { name: w.send }))
    await waitFor(() => expect(conversation.state().busy).toBe(false))
    expect(screen.getByTestId('assistant-read-from')).toHaveTextContent(/^Read from Pasted picture\. /)
  })

  it('the sentence for one file and for several, in both languages', () => {
    expect(w.proposal.readFrom(['calc.pdf'])).toBe('Read from calc.pdf. A scan or handwriting can be misread: check each value against the file.')
    expect(w.proposal.readFrom(['calc.pdf', 'photo.jpg', 'scan.pdf'])).toMatch(/^Read from calc\.pdf, photo\.jpg and scan\.pdf\. /)
    expect(ptBR.assistant.proposal.readFrom(['calc.pdf'])).toBe(
      'Lido de calc.pdf. Um documento digitalizado ou manuscrito pode ser lido errado: confira cada valor com o arquivo.',
    )
    expect(ptBR.assistant.proposal.readFrom(['calc.pdf', 'photo.jpg'])).toMatch(/^Lido de calc\.pdf e photo\.jpg\. /)
  })
})
