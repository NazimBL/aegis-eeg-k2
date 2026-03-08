import { create } from 'zustand'

interface BandsState {
  bands: Record<string, number>
  channel: string
  isLive: boolean
  setBands: (bands: Record<string, number>) => void
  setChannel: (channel: string) => void
  setIsLive: (live: boolean) => void
}

export const useBandsStore = create<BandsState>((set) => ({
  bands: {},
  channel: 'AF7',
  isLive: false,
  setBands: (bands) => set({ bands }),
  setChannel: (channel) => set({ channel }),
  setIsLive: (isLive) => set({ isLive }),
}))
