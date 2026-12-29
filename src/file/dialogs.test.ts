import { describe, expect, it, vi } from 'vitest'
import { createDialogHost, dialogTitle } from './dialogs.ts'
import { en } from '../text/en.ts'
import { ptBR } from '../text/ptBR.ts'

describe('the question before a save writes over a changed file (docs/spec-v1.md section 7, Saving; #571)', () => {
  it('offers Save as first, and Esc cancels', async () => {
    const host = createDialogHost(vi.fn())
    const answer = host.askOverwrite('pump.excalimathpad')
    const pending = host.getPending()!
    expect(pending).toMatchObject({ choices: ['save-as', 'overwrite', 'cancel'], escape: 'cancel' })
    expect(dialogTitle(pending, en)).toBe('pump.excalimathpad has changed on disk since this sheet read it. Overwrite it?')
    expect(dialogTitle(pending, ptBR)).toBe('pump.excalimathpad mudou no disco desde que esta folha o leu. Sobrescrever?')
    pending.answer('overwrite')
    await expect(answer).resolves.toBe('overwrite')
  })
})

describe('the update question (docs/spec-v1.md section 12, Updates)', () => {
  it('is one question however often a new deploy is announced', async () => {
    const host = createDialogHost(vi.fn())
    const first = host.askUpdate()
    const second = host.askUpdate()
    expect(second).toBe(first)
    await vi.waitFor(() => expect(host.getPending()?.kind).toBe('update'))
    host.getPending()!.answer('later')
    await expect(first).resolves.toBe('later')
    // Answered, it can be asked again.
    expect(host.askUpdate()).not.toBe(first)
  })

  it('waits for an open question, then asks', async () => {
    const host = createDialogHost(vi.fn())
    const restore = host.askRestore(null)
    const update = host.askUpdate()
    await Promise.resolve()
    expect(host.getPending()?.kind).toBe('restore')
    host.getPending()!.answer('discard')
    await expect(restore).resolves.toBe('discard')
    await vi.waitFor(() => expect(host.getPending()?.kind).toBe('update'))
    host.getPending()!.answer('reload')
    await expect(update).resolves.toBe('reload')
  })
})
