import type { SystemState, BandZone, EventSeverity } from '../types/states'

// ─── System state metadata ────────────────────────────────────────────────────

export interface SystemStateMeta {
  label: string
  color: string         // CSS var reference
  hex: string           // raw hex for canvas / inline style
  animation: 'slow-pulse' | 'sweep' | 'flicker' | 'spinner' | 'none'
  glowClass: string     // Tailwind/CSS class for box-shadow glow
}

export const SYSTEM_STATE_META: Record<SystemState, SystemStateMeta> = {
  STABLE: {
    label: 'STABLE',
    color: 'var(--state-stable)',
    hex: '#4ade80',
    animation: 'slow-pulse',
    glowClass: 'glow-stable',
  },
  WATCH: {
    label: 'WATCH',
    color: 'var(--state-watch)',
    hex: '#fb923c',
    animation: 'sweep',
    glowClass: 'glow-watch',
  },
  CRITICAL: {
    label: 'CRITICAL',
    color: 'var(--state-critical)',
    hex: '#f87171',
    animation: 'flicker',
    glowClass: 'glow-critical',
  },
  CALIBRATING: {
    label: 'CALIBRATING',
    color: 'var(--state-calibrating)',
    hex: '#60a5fa',
    animation: 'spinner',
    glowClass: 'glow-calibrating',
  },
  OFFLINE: {
    label: 'OFFLINE',
    color: 'var(--state-offline)',
    hex: '#4b5563',
    animation: 'none',
    glowClass: '',
  },
}

// ─── Band zone thresholds ─────────────────────────────────────────────────────

export function getBandZone(value: number | null): BandZone {
  if (value === null || value === undefined) return 'NO_SIGNAL'
  if (value < 0) return 'NO_SIGNAL'
  if (value <= 40) return 'LOW'
  if (value <= 70) return 'NORMAL'
  if (value <= 85) return 'ELEVATED'
  return 'CRITICAL'
}

export interface BandZoneMeta {
  color: string
  hex: string
  dimmed: boolean
  flickerBar: boolean
}

export const BAND_ZONE_META: Record<BandZone, BandZoneMeta> = {
  LOW: {
    color: 'var(--text-secondary)',
    hex: '#5a7a9e',
    dimmed: true,
    flickerBar: false,
  },
  NORMAL: {
    color: 'var(--primary)',
    hex: '#4d9fff',
    dimmed: false,
    flickerBar: false,
  },
  ELEVATED: {
    color: 'var(--state-watch)',
    hex: '#fb923c',
    dimmed: false,
    flickerBar: false,
  },
  CRITICAL: {
    color: 'var(--state-critical)',
    hex: '#f87171',
    dimmed: false,
    flickerBar: true,
  },
  NO_SIGNAL: {
    color: 'var(--text-dim)',
    hex: '#2a3f5a',
    dimmed: true,
    flickerBar: false,
  },
}

// ─── Event severity metadata ──────────────────────────────────────────────────

export interface EventSeverityMeta {
  prefix: string
  colorClass: string   // Tailwind text color class
  hex: string
}

export const EVENT_SEVERITY_META: Record<EventSeverity, EventSeverityMeta> = {
  ROUTINE: {
    prefix: '>',
    colorClass: 'text-text-primary',
    hex: '#e2eaf5',
  },
  ATTENTION: {
    prefix: '!',
    colorClass: 'text-state-watch',
    hex: '#fb923c',
  },
  CRITICAL: {
    prefix: '!!',
    colorClass: 'text-state-critical',
    hex: '#f87171',
  },
  ACTION: {
    prefix: '●',
    colorClass: 'text-primary',
    hex: '#4d9fff',
  },
  RESOLVED: {
    prefix: '✓',
    colorClass: 'text-state-stable',
    hex: '#4ade80',
  },
}

// ─── Waveform color by system state ──────────────────────────────────────────

export function getWaveformColor(state: SystemState): string {
  return SYSTEM_STATE_META[state].hex
}
