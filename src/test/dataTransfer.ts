/**
 * What a drop and a paste carry, which jsdom has none of: the parts of the browser's
 * `DataTransfer` and `DragEvent` that Excalidraw and the app read.
 */
export class DataTransferStub {
  private readonly texts = new Map<string, string>()
  readonly files: File[] = []

  get types() {
    return [...this.texts.keys(), ...(this.files.length > 0 ? ['Files'] : [])]
  }

  get items() {
    const files = this.files
    const list = [
      ...[...this.texts].map(([type, text]) => ({ kind: 'string', type, getAsFile: () => null, getAsString: (give: (text: string) => void) => give(text) })),
      ...files.map((file) => ({ kind: 'file', type: file.type, getAsFile: () => file })),
    ]
    return Object.assign(list, { add: (file: File) => void files.push(file) })
  }

  setData(type: string, text: string) {
    this.texts.set(type, text)
  }

  getData(type: string) {
    return this.texts.get(type) ?? ''
  }

  /** As a browser leaves the clipboard once the paste has been heard. */
  empty() {
    this.texts.clear()
    this.files.length = 0
  }
}

export class DragEventStub extends MouseEvent {
  readonly dataTransfer: DataTransferStub | null
  constructor(type: string, { dataTransfer = null, ...init }: MouseEventInit & { dataTransfer?: DataTransferStub | null } = {}) {
    super(type, init)
    this.dataTransfer = dataTransfer
  }
}

/** A `DataTransfer` that holds `texts`, by type, and `files`. */
export function carrying(texts: Record<string, string>, files: readonly File[] = []): DataTransferStub {
  const transfer = new DataTransferStub()
  for (const [type, text] of Object.entries(texts)) transfer.setData(type, text)
  transfer.files.push(...files)
  return transfer
}

/** A paste as the browser sends it, with what the clipboard holds. */
export function pasteEvent(clipboardData: DataTransferStub): Event {
  return Object.assign(new Event('paste', { bubbles: true, cancelable: true }), { clipboardData })
}
