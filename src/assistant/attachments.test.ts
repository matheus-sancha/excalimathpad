import { describe, expect, it } from 'vitest'
import { fileSize } from '../text/grouped.ts'
import { en } from '../text/en.ts'
import { ptBR } from '../text/ptBR.ts'
import {
  ACCEPT,
  attachFiles,
  CONVERSATION_MOST,
  kindOf,
  MESSAGE_MOST,
  PDF_MOST,
  PICTURE_MOST,
  takeFile,
  type FileLike,
  type NewAttachment,
  type TakeContext,
} from './attachments.ts'
import { PROVIDERS } from './providers.ts'

/**
 * What the Math assistant takes (docs/spec-v1.md section 8, Attachments: What is taken and Per
 * provider; section 13, Math assistant: Attachments; section 14, 0.10.0): every cap and every
 * refusal of the one rule, the typed address's PDF included, and their words in both languages.
 */
const MB = 1_000_000
const empty: TakeContext = { message: 0, conversation: 0, pdf: 'document' }
const file = (name: string, type: string, size: number) => ({ name, type, size })

describe('a file’s kind', () => {
  it('is the type the browser reports, one of five', () => {
    expect(kindOf('image/png', 'a')).toBe('png')
    expect(kindOf('image/jpeg', 'a.png')).toBe('jpeg')
    expect(kindOf('image/webp', 'a')).toBe('webp')
    expect(kindOf('image/gif', 'a')).toBe('gif')
    expect(kindOf('application/pdf', 'a')).toBe('pdf')
    // A reported type wins over the name.
    expect(kindOf('image/tiff', 'scan.png')).toBeNull()
    expect(kindOf('text/plain', 'notes.pdf')).toBeNull()
  })

  it('is judged by the extension only when the browser reports no type', () => {
    expect(kindOf('', 'photo.JPG')).toBe('jpeg')
    expect(kindOf('', 'photo.jpeg')).toBe('jpeg')
    expect(kindOf('', 'a.b.png')).toBe('png')
    expect(kindOf('', 'scan.pdf')).toBe('pdf')
    expect(kindOf('', 'scan.tiff')).toBeNull()
    expect(kindOf('', 'README')).toBeNull()
  })

  it('the paperclip’s accept is the five types', () => {
    expect(ACCEPT).toBe('image/png,image/jpeg,image/webp,image/gif,application/pdf')
  })
})

describe('takeFile', () => {
  it('takes a picture up to 5 MB and a PDF up to 15 MB, by the file’s own size', () => {
    expect(takeFile(file('photo.jpg', 'image/jpeg', PICTURE_MOST), empty)).toEqual({ kind: 'taken', file: 'jpeg' })
    expect(takeFile(file('photo.jpg', 'image/jpeg', PICTURE_MOST + 1), empty)).toEqual({
      kind: 'tooBig',
      name: 'photo.jpg',
      size: PICTURE_MOST + 1,
      most: 5 * MB,
      picture: true,
    })
    expect(takeFile(file('scan.pdf', 'application/pdf', PDF_MOST), empty)).toEqual({ kind: 'taken', file: 'pdf' })
    expect(takeFile(file('scan.pdf', 'application/pdf', PDF_MOST + 1), empty)).toEqual({
      kind: 'tooBig',
      name: 'scan.pdf',
      size: PDF_MOST + 1,
      most: 15 * MB,
      picture: false,
    })
  })

  it('refuses a type it doesn’t take, whatever its size', () => {
    expect(takeFile(file('scan.tiff', 'image/tiff', 10), empty)).toEqual({ kind: 'type', name: 'scan.tiff' })
    expect(takeFile(file('scan.tiff', '', 10), empty)).toEqual({ kind: 'type', name: 'scan.tiff' })
    expect(takeFile(file('movie.mp4', 'video/mp4', 900 * MB), empty)).toEqual({ kind: 'type', name: 'movie.mp4' })
  })

  it('takes 4 files on a message, and refuses a fifth', () => {
    expect(MESSAGE_MOST).toBe(4)
    expect(takeFile(file('a.png', 'image/png', 1), { ...empty, message: 3 })).toEqual({ kind: 'taken', file: 'png' })
    expect(takeFile(file('a.png', 'image/png', 1), { ...empty, message: 4 })).toEqual({ kind: 'tooMany', most: 4 })
  })

  it('keeps the conversation’s files that still go to 40 MB together', () => {
    expect(CONVERSATION_MOST).toBe(40 * MB)
    expect(takeFile(file('calc.pdf', 'application/pdf', 4 * MB), { ...empty, conversation: 36 * MB })).toEqual({ kind: 'taken', file: 'pdf' })
    expect(takeFile(file('calc.pdf', 'application/pdf', 9_100_000), { ...empty, conversation: 36_200_000 })).toEqual({
      kind: 'conversationFull',
      name: 'calc.pdf',
      size: 9_100_000,
      most: 40 * MB,
      now: 36_200_000,
    })
  })

  it('at a typed address, refuses a PDF when it is attached, and takes a picture', () => {
    const typed = { ...empty, pdf: null }
    expect(takeFile(file('scan.pdf', 'application/pdf', 10), typed)).toEqual({ kind: 'noPdf' })
    expect(takeFile(file('scan.pdf', '', 10), typed)).toEqual({ kind: 'noPdf' })
    expect(takeFile(file('photo.png', 'image/png', 10), typed)).toEqual({ kind: 'taken', file: 'png' })
  })

  it('takes a PDF at every built-in: each holds its PDF fact', () => {
    expect(PROVIDERS.map(({ id, pdf }) => [id, pdf])).toEqual([
      ['anthropic', 'document'],
      ['openai', 'file'],
      ['google', 'image_url'],
      ['openrouter', 'file'],
    ])
    for (const { pdf } of PROVIDERS) {
      expect(takeFile(file('scan.pdf', 'application/pdf', 10), { ...empty, pdf })).toEqual({ kind: 'taken', file: 'pdf' })
    }
  })

  it('refuses in order: the type, a typed address’s PDF, a fifth file, its own cap, the conversation’s', () => {
    const full: TakeContext = { message: 4, conversation: 39 * MB, pdf: null }
    expect(takeFile(file('x.bmp', 'image/bmp', 99 * MB), full).kind).toBe('type')
    expect(takeFile(file('x.pdf', 'application/pdf', 99 * MB), full).kind).toBe('noPdf')
    expect(takeFile(file('x.png', 'image/png', 99 * MB), full).kind).toBe('tooMany')
    expect(takeFile(file('x.png', 'image/png', 6 * MB), { ...full, message: 0 }).kind).toBe('tooBig')
    expect(takeFile(file('x.png', 'image/png', 2 * MB), { ...full, message: 0 }).kind).toBe('conversationFull')
  })
})

describe('the refusals’ words (section 13)', () => {
  it('are section 13’s, in English and in Português, with the language’s decimal mark', () => {
    const cases = [
      [(w: typeof en.assistant.files) => w.tooBig('photo.jpg', 8_200_000, 5 * MB, true), 'photo.jpg is 8.2 MB, and a picture can be 5 MB at most.', 'photo.jpg tem 8,2 MB, e uma imagem pode ter no máximo 5 MB.'],
      [(w: typeof en.assistant.files) => w.tooBig('scan.pdf', 21_400_000, 15 * MB, false), 'scan.pdf is 21.4 MB, and a PDF can be 15 MB at most.', 'scan.pdf tem 21,4 MB, e um PDF pode ter no máximo 15 MB.'],
      [
        (w: typeof en.assistant.files) => w.notType('scan.tiff'),
        "scan.tiff isn't a type the Math assistant takes: PNG, JPEG, WebP, GIF or PDF.",
        'scan.tiff não é um tipo que o Assistente de cálculo aceita: PNG, JPEG, WebP, GIF ou PDF.',
      ],
      [(w: typeof en.assistant.files) => w.tooMany(4), 'A message takes 4 files at most.', 'Uma mensagem aceita no máximo 4 arquivos.'],
      [
        (w: typeof en.assistant.files) => w.conversationFull('calc.pdf', 9_100_000, 40 * MB, 36_200_000),
        "calc.pdf is 9.1 MB, and this conversation's files can be 40 MB at most together (36.2 MB now). Take one off, or start a new chat.",
        'calc.pdf tem 9,1 MB, e os arquivos desta conversa podem ter no máximo 40 MB juntos (36,2 MB agora). Retire um, ou comece uma nova conversa.',
      ],
      [
        (w: typeof en.assistant.files) => w.noPdf('llm.example.com'),
        'llm.example.com takes no PDF here. Attach pictures of the pages instead.',
        'llm.example.com não aceita PDF aqui. Anexe imagens das páginas.',
      ],
      [(w: typeof en.assistant.files) => w.unreadable('photo.jpg'), "Couldn't read photo.jpg.", 'Não foi possível ler photo.jpg.'],
      [(w: typeof en.assistant.files) => w.chip(1, 'photo.jpg', 2_100_000), '1 · photo.jpg · 2.1 MB', '1 · photo.jpg · 2,1 MB'],
    ] as const
    for (const [word, english, portuguese] of cases) {
      expect(word(en.assistant.files)).toBe(english)
      expect(word(ptBR.assistant.files)).toBe(portuguese)
    }
    expect([en.assistant.files.attach, ptBR.assistant.files.attach]).toEqual(['Attach a picture or a PDF', 'Anexar uma imagem ou um PDF'])
    expect([en.assistant.files.dropHere, ptBR.assistant.files.dropHere]).toEqual(['Drop a picture or a PDF here', 'Solte uma imagem ou um PDF aqui'])
    expect([en.assistant.files.pasted, ptBR.assistant.files.pasted]).toEqual(['Pasted picture', 'Imagem colada'])
    expect([en.assistant.files.remove, ptBR.assistant.files.remove]).toEqual(['Remove', 'Remover'])
  })

  it('"Goes with your message" counts the files that will go, with their size together', () => {
    const files = { count: 2, size: 3_400_000 }
    expect(en.assistant.goesWith(9, 142, 3, 'api.anthropic.com', files)).toBe(
      'Goes with your message: the sheet (9 math elements, 142 lines, 3 texts), the Math guide, this conversation and 2 files (3.4 MB), to api.anthropic.com.',
    )
    expect(ptBR.assistant.goesWith(9, 142, 3, 'api.anthropic.com', files)).toBe(
      'Vai com a sua mensagem: a folha (9 blocos, 142 linhas, 3 textos), o Guia de cálculo, esta conversa e 2 arquivos (3,4 MB), para api.anthropic.com.',
    )
    expect(en.assistant.goesWith(1, 1, 1, 'h', { count: 1, size: 80_000 })).toBe(
      'Goes with your message: the sheet (1 math element, 1 line, 1 text), the Math guide, this conversation and 1 file (80 kB), to h.',
    )
    expect(ptBR.assistant.goesWithEmpty('h', { count: 1, size: 80_000 })).toBe(
      'Vai com a sua mensagem: o Guia de cálculo, esta conversa e 1 arquivo (80 kB), para h. A folha está vazia.',
    )
    // With no file, as the second slice wrote it.
    expect(en.assistant.goesWith(9, 142, 3, 'h')).toBe(
      'Goes with your message: the sheet (9 math elements, 142 lines, 3 texts), the Math guide and this conversation, to h.',
    )
    expect(en.assistant.goesWithEmpty('h')).toBe('Goes with your message: the Math guide and this conversation, to h. The sheet is empty.')
  })

  it('a size is in MB with one decimal, in kB below 0.1 MB, rounded up', () => {
    expect(fileSize(2_100_000, 'en')).toBe('2.1 MB')
    expect(fileSize(2_100_000, 'pt-BR')).toBe('2,1 MB')
    expect(fileSize(100_000, 'en')).toBe('0.1 MB')
    expect(fileSize(99_999, 'en')).toBe('100 kB')
    expect(fileSize(83_456, 'pt-BR')).toBe('84 kB')
    expect(fileSize(5_000_001, 'en')).toBe('5.1 MB')
    expect(fileSize(40_000_000, 'en')).toBe('40.0 MB')
  })
})

/** A file as another window makes it: a jsdom iframe's own `File`, never this window's. */
function otherWindowFile(bits: string, name: string, type: string): FileLike {
  const frame = document.createElement('iframe')
  document.body.append(frame)
  const OtherFile = (frame.contentWindow as unknown as { File: typeof File }).File
  const made = new OtherFile([bits], name, { type })
  frame.remove()
  return made
}

/** A conversation's side of attaching: what is attached, and what the rule reads. */
function holder(conversation = 0) {
  const attached: NewAttachment[] = []
  return {
    attached,
    to: {
      context: () => ({ message: attached.length, conversation: conversation + attached.reduce((total, { blob }) => total + blob.size, 0) }),
      attach: (file: NewAttachment) => void attached.push(file),
    },
  }
}

describe('attachFiles', () => {
  it('takes a file another window made, reading only its name, type, size and bytes', async () => {
    const foreign = otherWindowFile('PNG bytes', 'photo.png', 'image/png')
    expect(foreign instanceof File).toBe(false)
    const { attached, to } = holder()
    expect(await attachFiles([foreign], to, 'document')).toEqual([])
    expect(attached).toHaveLength(1)
    expect(attached[0]).toMatchObject({ name: 'photo.png', kind: 'png' })
    expect(attached[0].blob.type).toBe('image/png')
    expect(await attached[0].blob.text()).toBe('PNG bytes')
  })

  it('attaches the files taken in their order, and gives each refusal in its place', async () => {
    const { attached, to } = holder()
    const files = [
      new File(['1'], 'one.png', { type: 'image/png' }),
      new File(['x'], 'scan.tiff', { type: 'image/tiff' }),
      new File(['2'], 'two.pdf', { type: 'application/pdf' }),
      new File(['3'], 'three.gif', { type: 'image/gif' }),
      new File(['4'], 'four.webp', { type: 'image/webp' }),
      new File(['5'], 'five.jpg', { type: 'image/jpeg' }),
    ]
    const refusals = await attachFiles(files, to, 'file')
    expect(attached.map(({ name }) => name)).toEqual(['one.png', 'two.pdf', 'three.gif', 'four.webp'])
    expect(refusals).toEqual([
      { kind: 'type', name: 'scan.tiff' },
      { kind: 'tooMany', most: 4 },
    ])
  })

  it('reads no file the rule refused, and says when one couldn’t be read', async () => {
    const read: string[] = []
    const like = (name: string, type: string, size: number, fails = false): FileLike => ({
      name,
      type,
      size,
      arrayBuffer: () => {
        read.push(name)
        return fails ? Promise.reject(new Error('gone')) : Promise.resolve(new ArrayBuffer(size))
      },
    })
    const { attached, to } = holder()
    const refusals = await attachFiles([like('huge.png', 'image/png', 6 * MB), like('gone.jpg', 'image/jpeg', 10, true), like('ok.png', 'image/png', 10)], to, null)
    expect(read).toEqual(['gone.jpg', 'ok.png'])
    expect(attached.map(({ name }) => name)).toEqual(['ok.png'])
    expect(refusals).toEqual([
      { kind: 'tooBig', name: 'huge.png', size: 6 * MB, most: 5 * MB, picture: true },
      { kind: 'unreadable', name: 'gone.jpg' },
    ])
  })

  it('judges a file again once read, against what was attached meanwhile', async () => {
    const { attached, to } = holder(39 * MB)
    let release = () => {}
    const slow: FileLike = {
      name: 'slow.png',
      type: 'image/png',
      size: 600_000,
      arrayBuffer: () => new Promise((resolve) => (release = () => resolve(new ArrayBuffer(600_000)))),
    }
    const first = attachFiles([slow], to, 'document')
    // Another way in attaches a file while the first is read.
    await attachFiles([new File([new Uint8Array(600_000)], 'fast.png', { type: 'image/png' })], to, 'document')
    release()
    expect(await first).toEqual([{ kind: 'conversationFull', name: 'slow.png', size: 600_000, most: 40 * MB, now: 39_600_000 }])
    expect(attached.map(({ name }) => name)).toEqual(['fast.png'])
  })
})
