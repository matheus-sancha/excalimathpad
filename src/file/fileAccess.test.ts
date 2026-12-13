import { afterEach, describe, expect, it, vi } from 'vitest'
import { browserFileAccess } from './fileAccess.ts'

/** The browser's file access where there is no Save picker (docs/spec-v1.md section 7): a download. */

afterEach(() => {
  vi.restoreAllMocks()
})

describe('with no Save picker', () => {
  it('Save as is a download named as suggested, My formulas’ Save as sheet… included (#389)', async () => {
    const clicked: { download: string; href: string }[] = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push({ download: this.download, href: this.href })
    })
    URL.createObjectURL = vi.fn(() => 'blob:sheet')
    URL.revokeObjectURL = vi.fn()
    // jsdom has no File System Access API, as Firefox and Safari don't.
    const files = browserFileAccess(window)

    expect(await files.saveAs('Minhas fórmulas.excalimathpad', '{}')).toEqual({ name: 'Minhas fórmulas.excalimathpad', handle: null })
    expect(clicked).toEqual([{ download: 'Minhas fórmulas.excalimathpad', href: 'blob:sheet' }])
  })
})
