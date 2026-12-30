/// <reference types="vite-plugin-pwa/client" />
import { Children, type ReactElement, type ReactNode } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { AppProps } from '../../src/App.tsx'

/**
 * The web app's request port, as its entry hands it to App (docs/spec-v1.md section 12a, Data
 * protection). Here, as no test in `src/` may name a request API (`requestApis.test.ts`); the
 * plugin's is `assistant.test.ts`'s.
 */
const drawn = vi.hoisted(() => ({ tree: null as ReactNode }))
vi.mock('react-dom/client', () => ({ createRoot: () => ({ render: (tree: ReactNode) => (drawn.tree = tree) }) }))
vi.mock('virtual:pwa-register', () => ({ registerSW: () => () => Promise.resolve() }))

const fetched = vi.fn<typeof window.fetch>()
beforeEach(() => {
  vi.stubGlobal('fetch', fetched)
  // Its stores name it at the start; none is opened here.
  vi.stubGlobal('indexedDB', {})
})
afterEach(() => vi.unstubAllGlobals())

it('sends a request as it was asked, and follows no redirect', async () => {
  await import('../../src/main.tsx')
  const app = Children.only((drawn.tree as ReactElement<{ children: ReactElement<AppProps> }>).props.children)
  // Nothing is asked for by starting the app.
  expect(fetched).not.toHaveBeenCalled()

  const answer = new Response('data: [DONE]', { status: 200 })
  fetched.mockResolvedValue(answer)
  const init = { method: 'POST' as const, headers: { authorization: 'Bearer canary' }, body: '{}', signal: new AbortController().signal }
  await expect(app.props.assistant!.request('https://api.example.com/v1/messages', init)).resolves.toBe(answer)
  expect(fetched.mock.calls).toEqual([['https://api.example.com/v1/messages', { ...init, redirect: 'error' }]])
})
