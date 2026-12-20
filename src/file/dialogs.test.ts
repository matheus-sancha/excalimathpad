import { describe, expect, it, vi } from 'vitest'
import { createDialogHost } from './dialogs.ts'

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
