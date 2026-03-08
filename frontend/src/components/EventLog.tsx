import { useEffect, useRef } from 'react'
import { useAegisStore } from '../store/aegisStore'
import { EVENT_SEVERITY_META } from '../lib/systemStates'
import { useScrambleQueue } from '../lib/textScramble'
import type { QueueItem } from '../lib/textScramble'
import type { EventLogEntry } from '../types/sensor'

// Blinking cursor style injected once
const CURSOR_STYLE = `
@keyframes aegis-cursor-blink {
  0%, 49% { opacity: 1; }
  50%, 100% { opacity: 0; }
}
.aegis-cursor {
  animation: aegis-cursor-blink 1s step-start infinite;
}
`
let cursorStyleInjected = false
function injectCursorStyle() {
  if (cursorStyleInjected) return
  const el = document.createElement('style')
  el.textContent = CURSOR_STYLE
  document.head.appendChild(el)
  cursorStyleInjected = true
}

function formatLogTime(ts: number): string {
  return new Date(ts).toTimeString().slice(0, 8)
}

// Determines per-entry opacity — older entries at the top fade out
function entryOpacity(index: number, total: number): number {
  if (total <= 5) return 1
  const normalized = index / (total - 1)   // 0 = oldest, 1 = newest
  if (normalized > 0.6) return 1
  if (normalized < 0.1) return 0.15
  return 0.15 + (normalized - 0.1) / 0.5 * 0.85
}

export function EventLog() {
  const eventLog = useAegisStore(s => s.eventLog)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    injectCursorStyle()
  }, [])

  // Map entries to QueueItems for sequential cipher decode
  const queueItems: QueueItem[] = eventLog.map((e: EventLogEntry) => ({
    id: e.id,
    text: e.message,
  }))

  const decoded = useScrambleQueue(queueItems, 600)

  // Build a lookup from id → entry (for severity/timestamp)
  const entryMap = new Map(eventLog.map(e => [e.id, e]))

  // Auto-scroll to bottom when new entries arrive
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    el.scrollTop = el.scrollHeight
  }, [decoded.length])

  return (
    <div
      className="relative flex flex-col h-full min-h-0 overflow-hidden"
      style={{
        backgroundColor: '#0d1320',
        border: '1px solid #1a2540',
        boxShadow: 'inset 0 1px 0 rgba(77,159,255,0.08)',
      }}
    >
      {/* Label */}
      <div
        className="px-3 pt-2.5 pb-1.5 flex-shrink-0"
        style={{ borderBottom: '1px solid #1a2540' }}
      >
        <span className="font-mono" style={{ color: '#5a7a9e', fontSize: '0.6rem' }}>
          // システムログ
        </span>
      </div>

      {/* Scrollable log area */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto px-3 pt-2 pb-1"
        style={{
          scrollbarWidth: 'none',     // Firefox
          msOverflowStyle: 'none',    // IE
        }}
      >
        {decoded.length === 0 && (
          <div className="font-mono" style={{ color: '#2a3f5a', fontSize: '0.6rem' }}>
            {'> AWAITING EVENTS...'}
          </div>
        )}

        {decoded.map((item, idx) => {
          const entry = entryMap.get(item.id)
          if (!entry) return null
          const severityMeta = EVENT_SEVERITY_META[entry.severity]
          const opacity = entryOpacity(idx, decoded.length)

          return (
            <div
              key={item.id}
              className="font-mono mb-1 flex items-start gap-1.5"
              style={{ opacity, fontSize: '0.62rem', lineHeight: 1.5 }}
            >
              {/* Prefix */}
              <span
                className="flex-shrink-0"
                style={{ color: severityMeta.hex, minWidth: '1rem' }}
              >
                {severityMeta.prefix}
              </span>

              {/* Timestamp */}
              <span
                className="flex-shrink-0"
                style={{ color: '#2a3f5a', fontSize: '0.55rem', paddingTop: '0.05rem' }}
              >
                {formatLogTime(entry.timestamp)}
              </span>

              {/* Message text — cipher decodes in */}
              <span style={{ color: severityMeta.hex }}>
                {item.displayText || '\u00a0'}
              </span>
            </div>
          )
        })}
      </div>

      {/* Blinking cursor at the very bottom */}
      <div
        className="px-3 pb-2 pt-1 flex-shrink-0 font-mono"
        style={{ color: '#4d9fff', fontSize: '0.7rem' }}
      >
        <span className="aegis-cursor">_</span>
      </div>
    </div>
  )
}
