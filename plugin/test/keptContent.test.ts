import { act, cleanup, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { notices, Platform, type WorkspaceLeaf } from './obsidian.ts'
import { vaultWith } from './harness.ts'
import { carrying, pasteEvent } from '../../src/test/dataTransfer.ts'
import { wordsFor } from '../../src/text/words.ts'

/**
 * What a sheet keeps (docs/spec-v1.md section 7), on Obsidian's phone app: there Excalidraw
 * draws no toast, so the user is told by a notice (section 13, App).
 */
const words = wordsFor('en').canvas
let leaf: WorkspaceLeaf | null = null

beforeEach(() => {
  notices.length = 0
  Platform.isMobile = true
  Platform.isPhone = true
})

afterEach(async () => {
  await act(async () => leaf?.detach())
  cleanup()
  Platform.isMobile = false
  Platform.isPhone = false
})

it('tells of a part left out of the file and of a picture left out of a paste', async () => {
  const box = { type: 'rectangle', id: 'box', x: 0, y: 0, width: 100, height: 60 }
  const vault = await vaultWith({ 'a.excalimathpad': JSON.stringify({ type: 'excalidraw', elements: [box, { ...box, id: 'page', type: 'iframe' }] }) })
  leaf = await act(() => vault.open('a.excalimathpad'))
  await waitFor(() => expect(notices).toEqual([words.partLeftOut]))

  const paste = pasteEvent(carrying({ 'text/html': '<p>Web text</p><img src="https://example.com/a.png">', 'text/plain': 'Web text' }))
  const excalidraw = leaf.containerEl.querySelector<HTMLElement>('.excalidraw')!
  excalidraw.focus()
  document.elementFromPoint = () => excalidraw.querySelector('canvas')
  act(() => void excalidraw.dispatchEvent(paste))
  await waitFor(() => expect(notices).toEqual([words.partLeftOut, words.pictureLeftOut]))
})
