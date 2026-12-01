import type { PdfShape } from './providers.ts'

/*
 * What the Math assistant takes as an attachment (docs/spec-v1.md section 8, Math assistant,
 * Attachments: What is taken; section 14, 0.10.0). `takeFile` is the one rule, pure: from a
 * file's reported type, its name's extension and its size, the files already on the message,
 * the files of the conversation that still go and the provider's PDF fact, to "taken" or a
 * refusal's code with its numbers. The words are the text tables' (`assistant.files`).
 */

/**
 * A file as the app reads it: only these four, never `instanceof File` (section 14, 0.10.0). A
 * file dropped or pasted in an Obsidian pop-out belongs to the pop-out's window and fails that
 * test against the code's own `File`; a pasted picture is this with the name "Pasted picture".
 */
export interface FileLike {
  readonly name: string
  readonly type: string
  readonly size: number
  arrayBuffer(): Promise<ArrayBuffer>
}

/** The five types taken, each by the media type a browser reports for it. */
export type FileKind = 'png' | 'jpeg' | 'webp' | 'gif' | 'pdf'

export const MEDIA_TYPES: Readonly<Record<FileKind, string>> = {
  png: 'image/png',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  pdf: 'application/pdf',
}

/** The paperclip's `accept`: the five types. */
export const ACCEPT = Object.values(MEDIA_TYPES).join(',')

/** The caps, by the file's own size, in bytes (a megabyte is 1,000,000). */
export const PICTURE_MOST = 5_000_000
export const PDF_MOST = 15_000_000
/** Files on one message. */
export const MESSAGE_MOST = 4
/** The files of one conversation that still go, together. */
export const CONVERSATION_MOST = 40_000_000

const EXTENSIONS: Readonly<Record<string, FileKind>> = { png: 'png', jpg: 'jpeg', jpeg: 'jpeg', webp: 'webp', gif: 'gif', pdf: 'pdf' }

/**
 * A file's kind: by the type the browser reports, and by its name's extension only when it
 * reports none. Null for any other type, or no type and another extension.
 */
export function kindOf(type: string, name: string): FileKind | null {
  if (type !== '') return (Object.keys(MEDIA_TYPES) as FileKind[]).find((kind) => MEDIA_TYPES[kind] === type.toLowerCase()) ?? null
  const extension = /\.([^.]+)$/.exec(name)?.[1]?.toLowerCase()
  return (extension !== undefined && EXTENSIONS[extension]) || null
}

export const isPicture = (kind: FileKind) => kind !== 'pdf'

/** The extension of the name a file is sent under, from its type (section 14, 0.10.0, The fixed name). */
const SENT_EXTENSIONS: Readonly<Record<FileKind, string>> = { png: 'png', jpeg: 'jpg', webp: 'webp', gif: 'gif', pdf: 'pdf' }

/**
 * The name the provider gets a file under (section 8, What goes, and when): `file-1.png`,
 * `file-2.pdf`, by its number in the conversation. Never the file's own name.
 */
export const sentName = (number: number, kind: FileKind) => `file-${number}.${SENT_EXTENSIONS[kind]}`

/** Why a file isn't attached: a code with its numbers, each worded by the text tables. */
export type Refusal =
  /** Not one of the five types. */
  | { kind: 'type'; name: string }
  /** A PDF on a typed address, which takes none. */
  | { kind: 'noPdf' }
  /** A fifth file on one message. */
  | { kind: 'tooMany'; most: number }
  /** Over its own cap: a picture's or a PDF's. */
  | { kind: 'tooBig'; name: string; size: number; most: number; picture: boolean }
  /** It would take the conversation's files that still go past their cap; `now` is their size. */
  | { kind: 'conversationFull'; name: string; size: number; most: number; now: number }
  /** The device couldn't read it (not `takeFile`'s: the read after it). */
  | { kind: 'unreadable'; name: string }

export type Taken = { kind: 'taken'; file: FileKind }

/** What `takeFile` reads besides the file. */
export interface TakeContext {
  /** Files already on the message, before Send. */
  message: number
  /** The size of the conversation's files that still go, the message's included. */
  conversation: number
  /** The provider's PDF fact: null for a typed address, which takes no PDF. */
  pdf: PdfShape | null
}

/**
 * Whether a file is taken (section 8, What is taken). The refusals in order: a type not taken,
 * a PDF where the provider takes none, a fifth file on the message, a file over its own cap,
 * then one that would take the conversation's files past 40 MB.
 */
export function takeFile(file: { name: string; type: string; size: number }, context: TakeContext): Taken | Refusal {
  const kind = kindOf(file.type, file.name)
  if (kind === null) return { kind: 'type', name: file.name }
  if (kind === 'pdf' && context.pdf === null) return { kind: 'noPdf' }
  if (context.message >= MESSAGE_MOST) return { kind: 'tooMany', most: MESSAGE_MOST }
  const picture = isPicture(kind)
  const most = picture ? PICTURE_MOST : PDF_MOST
  if (file.size > most) return { kind: 'tooBig', name: file.name, size: file.size, most, picture }
  if (context.conversation + file.size > CONVERSATION_MOST) {
    return { kind: 'conversationFull', name: file.name, size: file.size, most: CONVERSATION_MOST, now: context.conversation }
  }
  return { kind: 'taken', file: kind }
}

/** A file read and taken, for the conversation to number and hold. */
export interface NewAttachment {
  /** The name shown: the file's own, or "Pasted picture". Never sent. */
  name: string
  kind: FileKind
  /** The bytes as read, held as a `Blob` of this window's: what is sent is these, unchanged. */
  blob: Blob
}

/** What attaching needs of the conversation: what is on the message and what still goes, then where a file goes. */
export interface AttachTo {
  context: () => Omit<TakeContext, 'pdf'>
  attach: (file: NewAttachment) => void
}

/**
 * Attaches `files` in their order (the paperclip's several, a drop's, a paste's pictures): each
 * judged by `takeFile` against what is attached by then, then read whole. A file refused or
 * unreadable is left out, and the others are attached. Gives the refusals, in the files' order.
 * Files are read only after the rule took them, and judged again once read, since another way
 * in may have attached a file meanwhile.
 */
export async function attachFiles(files: readonly FileLike[], to: AttachTo, pdf: PdfShape | null): Promise<Refusal[]> {
  const refusals = new Map<number, Refusal>()
  const reading: { index: number; file: FileLike; bytes: Promise<ArrayBuffer> }[] = []
  let { message, conversation } = to.context()
  files.forEach((file, index) => {
    const taken = takeFile(file, { message, conversation, pdf })
    if (taken.kind !== 'taken') {
      refusals.set(index, taken)
      return
    }
    message++
    conversation += file.size
    // Called on the file itself, whatever window made it.
    reading.push({ index, file, bytes: Promise.resolve().then(() => file.arrayBuffer()) })
  })
  const read = await Promise.allSettled(reading.map(({ bytes }) => bytes))
  read.forEach((result, at) => {
    const { index, file } = reading[at]
    if (result.status === 'rejected') {
      refusals.set(index, { kind: 'unreadable', name: file.name })
      return
    }
    const bytes = result.value
    const taken = takeFile({ name: file.name, type: file.type, size: bytes.byteLength }, { ...to.context(), pdf })
    if (taken.kind !== 'taken') refusals.set(index, taken)
    else to.attach({ name: file.name, kind: taken.file, blob: new Blob([bytes], { type: MEDIA_TYPES[taken.file] }) })
  })
  return [...refusals.entries()].sort(([a], [b]) => a - b).map(([, refusal]) => refusal)
}
