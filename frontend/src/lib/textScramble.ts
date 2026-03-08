import { useEffect, useRef, useState, useCallback } from 'react'

const CHARSET = 'ABCDEFXYZ0123456789'

function randomChar(): string {
  return CHARSET[Math.floor(Math.random() * CHARSET.length)]
}

// ─── Core scramble function ───────────────────────────────────────────────────
// Resolves characters left-to-right. Each character gets an equal share of the
// total duration. Frame interval is ~33ms (≈30fps) — fast enough to look alive,
// slow enough to read the resolved characters as they land.

export function scrambleText(
  target: string,
  durationMs: number,
  onFrame: (text: string) => void,
  onComplete?: () => void
): () => void {
  const clampedDuration = Math.max(600, durationMs)
  const chars = target.split('')
  const totalChars = chars.length
  const resolveInterval = clampedDuration / totalChars
  const frameInterval = 33

  let resolvedCount = 0
  let elapsed = 0
  let rafId: number

  function frame() {
    elapsed += frameInterval
    resolvedCount = Math.min(totalChars, Math.floor(elapsed / resolveInterval))

    const display = chars.map((ch, i) => {
      if (i < resolvedCount) return ch
      if (ch === ' ') return ' '
      return randomChar()
    }).join('')

    onFrame(display)

    if (resolvedCount < totalChars) {
      rafId = window.setTimeout(frame, frameInterval)
    } else {
      onFrame(target)
      onComplete?.()
    }
  }

  rafId = window.setTimeout(frame, frameInterval)

  return () => window.clearTimeout(rafId)
}

// ─── React hook ───────────────────────────────────────────────────────────────
// Usage: const { displayText, isDecoding } = useTextScramble(text, durationMs)
// Re-triggers automatically when `text` changes.
// Optional `enabled` flag — if false, displays text without animation.

export function useTextScramble(
  text: string,
  durationMs = 600,
  enabled = true
): { displayText: string; isDecoding: boolean } {
  const [displayText, setDisplayText] = useState(enabled ? '' : text)
  const [isDecoding, setIsDecoding] = useState(false)
  const cancelRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    if (!enabled) {
      setDisplayText(text)
      setIsDecoding(false)
      return
    }

    // Cancel any in-flight animation before starting a new one
    if (cancelRef.current) {
      cancelRef.current()
    }

    setIsDecoding(true)

    const cancel = scrambleText(
      text,
      durationMs,
      (frame) => setDisplayText(frame),
      () => setIsDecoding(false)
    )

    cancelRef.current = cancel

    return () => {
      cancel()
      cancelRef.current = null
    }
  }, [text, durationMs, enabled])

  return { displayText, isDecoding }
}

// ─── Queue hook ───────────────────────────────────────────────────────────────
// For the Event Log: items decode sequentially, never simultaneously.
// Returns a list of items with a `displayText` attached to each.

export interface QueueItem {
  id: string
  text: string
}

export interface DecodedItem {
  id: string
  text: string
  displayText: string
  isDecoding: boolean
}

export function useScrambleQueue(
  items: QueueItem[],
  durationMs = 600
): DecodedItem[] {
  const [decoded, setDecoded] = useState<Record<string, string>>({})
  const [decoding, setDecoding] = useState<Record<string, boolean>>({})
  const queueRef = useRef<string[]>([])
  const busyRef = useRef(false)
  const cancelRef = useRef<(() => void) | null>(null)

  const processNext = useCallback(() => {
    if (busyRef.current || queueRef.current.length === 0) return
    const id = queueRef.current.shift()!
    const item = items.find(i => i.id === id)
    if (!item) {
      processNext()
      return
    }

    busyRef.current = true
    setDecoding(prev => ({ ...prev, [id]: true }))

    const cancel = scrambleText(
      item.text,
      durationMs,
      (frame) => setDecoded(prev => ({ ...prev, [id]: frame })),
      () => {
        setDecoding(prev => ({ ...prev, [id]: false }))
        busyRef.current = false
        processNext()
      }
    )
    cancelRef.current = cancel
  }, [items, durationMs])

  useEffect(() => {
    return () => { cancelRef.current?.() }
  }, [])

  // Enqueue any items not yet decoded or in queue
  useEffect(() => {
    let changed = false
    items.forEach(item => {
      if (decoded[item.id] === undefined && !queueRef.current.includes(item.id)) {
        queueRef.current.push(item.id)
        changed = true
      }
    })
    if (changed) processNext()
  }, [items, decoded, processNext])

  return items.map(item => ({
    id: item.id,
    text: item.text,
    displayText: decoded[item.id] ?? '',
    isDecoding: decoding[item.id] ?? false,
  }))
}
