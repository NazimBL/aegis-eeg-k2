// Simulated values mirroring the real API shape.
// TODO: verify with backend developer before integration

function jitter(base: number, range: number): number {
  return base + (Math.random() - 0.5) * range
}

export function getMockBands(): Record<string, number> {
  return {
    delta: jitter(0.35, 0.1),
    theta: jitter(0.25, 0.08),
    alpha: jitter(0.20, 0.08),
    beta: jitter(0.15, 0.06),
    gamma: jitter(0.05, 0.03),
  }
}

export function getMockRaw(): number[] {
  return Array.from({ length: 256 }, () => (Math.random() - 0.5) * 2)
}

export function getMockInsight(): { state: string; confidence: number } {
  const states = ['STABLE', 'WATCH', 'CRITICAL', 'CALIBRATING']
  return {
    state: states[Math.floor(Math.random() * states.length)],
    confidence: Math.random(),
  }
}
