import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useWords } from '../text/words.ts'
import type { FileLike } from './attachments.ts'
import { Chat } from './Chat.tsx'
import type { Conversation } from './conversation.ts'
import type { AssistantPorts, SetupStore } from './ports.ts'
import { SetupCard } from './SetupCard.tsx'
import { setupKeeper } from './setup.ts'
import { canSend, type AssistantSheet } from './sheet.ts'
import { keepDrops } from './tabDrop.ts'
import './AssistantTab.css'

export interface AssistantTabProps {
  /** How a request is made and where the setup is kept (`ports.ts`). */
  ports: AssistantPorts
  /** In Obsidian, where the card's words on the key's place differ (section 13). */
  vault?: boolean
  /**
   * The open sheet's conversation, held above the tab (section 14, 0.7.0), and the sheet it
   * reads. Without them the tab holds the setup card only.
   */
  conversation?: Conversation
  sheet?: AssistantSheet
  /**
   * The third slice, attachments (section 14, 0.10.0): the build's switch, `__ATTACHMENTS__`,
   * read here and nowhere else; a test passes it. Off, there is no paperclip, the tab adds no
   * drop listener and the field takes no picture: the second slice exactly.
   */
  attachments?: boolean
}

/** Where a drop on the tab goes: the chat hands its attach while it is drawn, and null when it goes. */
export type DropTo = (attach: ((files: readonly FileLike[]) => void) | null) => void

/**
 * The Math assistant's tab (docs/spec-v1.md section 8, Math assistant): the seventh of the
 * Sheet panel, whose frame, heading and tab the canvas draws. With no setup saved it holds
 * the setup card; with one, the conversation, whose field gives way to the card when the key
 * button opens it or the key is removed. Where the home has no store (an Obsidian older than
 * 1.11.4) it says so and holds nothing else. With attachments on, its body keeps every drop
 * off the canvas (`keepDrops`), with or without a setup, and hands it to the chat when there
 * is one.
 */
export function AssistantTab({ ports, vault = false, conversation, sheet, attachments = __ATTACHMENTS__ }: AssistantTabProps) {
  const words = useWords().assistant
  const body = useRef<HTMLDivElement>(null)
  const dropTo = useRef<((files: readonly FileLike[]) => void) | null>(null)
  const [dragging, setDragging] = useState(false)
  useEffect(() => {
    const tab = body.current
    if (!attachments || !tab) return
    return keepDrops(tab, {
      // The line shows only where a drop attaches: with no chat, a drop does nothing.
      over: (on) => setDragging(on && dropTo.current !== null),
      drop: (files) => dropTo.current?.(files),
    })
  }, [attachments])
  return (
    <div ref={body} className="sheet-panel assistant-tab" data-testid="assistant-tab">
      {ports.store ? (
        <Inside
          store={ports.store}
          request={ports.request}
          vault={vault}
          conversation={conversation}
          sheet={sheet}
          dropTo={attachments ? (attach) => void (dropTo.current = attach) : null}
        />
      ) : (
        <p className="assistant-card__about">{words.needsObsidian}</p>
      )}
      {dragging && (
        <p className="assistant-tab__drop" data-testid="assistant-drop">
          {words.files.dropHere}
        </p>
      )}
    </div>
  )
}

function Inside({
  store,
  request,
  vault,
  conversation,
  sheet,
  dropTo,
}: {
  store: SetupStore
  request: AssistantPorts['request']
  vault: boolean
  conversation?: Conversation
  sheet?: AssistantSheet
  dropTo: DropTo | null
}) {
  const keeper = setupKeeper(store)
  const { setup } = useSyncExternalStore(keeper.subscribe, keeper.state)
  const [card, setCard] = useState(false)
  const setupCard = <SetupCard keeper={keeper} request={request} vault={vault} />
  if (!conversation || !sheet || !setup) return setupCard
  return (
    <Chat
      conversation={conversation}
      sheet={sheet}
      setup={setup}
      keeper={keeper}
      request={request}
      onKey={() => setCard(!card)}
      composer={card || !canSend(setup) ? setupCard : undefined}
      dropTo={dropTo}
    />
  )
}
