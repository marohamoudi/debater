/**
 * Zustand store for live debate state.
 * Manages: turn tracking, timer, connection status, message queue.
 */

import { create } from 'zustand'
import type { Debate, DebateMessage, DebaterSide, RoundPhase } from '@/types/database'

interface DebateStore {
  // Live debate state
  debateId:       string | null
  status:         string
  currentRound:   number
  currentPhase:   RoundPhase | null
  activeSpeaker:  DebaterSide | null
  timeRemaining:  number
  isConnected:    boolean
  isSending:      boolean

  // Messages buffer (Realtime fills this)
  messages:       DebateMessage[]

  // Actions
  initDebate:     (debate: Debate) => void
  addMessage:     (msg: DebateMessage) => void
  setActiveSpeaker: (side: DebaterSide | null) => void
  setTimeRemaining: (seconds: number) => void
  setConnected:   (connected: boolean) => void
  setSending:     (sending: boolean) => void
  updateDebate:   (partial: Partial<Debate>) => void
  reset:          () => void
}

const initialState = {
  debateId:      null,
  status:        'waiting',
  currentRound:  0,
  currentPhase:  null as RoundPhase | null,
  activeSpeaker: null as DebaterSide | null,
  timeRemaining: 0,
  isConnected:   false,
  isSending:     false,
  messages:      [] as DebateMessage[],
}

export const useDebateStore = create<DebateStore>((set, get) => ({
  ...initialState,

  initDebate: (debate: Debate) => {
    set({
      debateId:      debate.id,
      status:        debate.status,
      currentRound:  debate.current_round,
      currentPhase:  debate.current_phase,
      timeRemaining: debate.round_duration_sec,
    })
  },

  addMessage: (msg: DebateMessage) => {
    set(state => {
      if (state.messages.find(m => m.id === msg.id)) return state
      return { messages: [...state.messages, msg] }
    })
  },

  setActiveSpeaker: (side) => set({ activeSpeaker: side }),
  setTimeRemaining: (seconds) => set({ timeRemaining: seconds }),
  setConnected:     (connected) => set({ isConnected: connected }),
  setSending:       (sending) => set({ isSending: sending }),

  updateDebate: (partial: Partial<Debate>) => {
    set(state => ({
      status:       partial.status        ?? state.status,
      currentRound: partial.current_round ?? state.currentRound,
      currentPhase: partial.current_phase ?? state.currentPhase,
    }))
  },

  reset: () => set(initialState),
}))
