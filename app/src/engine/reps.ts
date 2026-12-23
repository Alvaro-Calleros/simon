export type Phase = 'waiting' | 'top' | 'descending' | 'bottom' | 'ascending'
export type RepEvent = 'started' | 'completed' | 'partial'

export type RepConfig = { top: number; bottom: number; hysteresis: number; minDuration: number; startsAtBottom: boolean }
export type RepState = { phase: Phase; count: number; startedAt: number; minAngle: number }

export const initialRepState: RepState = { phase: 'waiting', count: 0, startedAt: 0, minAngle: 180 }

type Step = { state: RepState; event?: RepEvent }

/** Port of engine/simon_engine/reps.py. Both are tested against the same fixtures. */
export const step = (previous: RepState, angle: number, t: number, config: RepConfig): Step => {
  if (previous.phase === 'waiting' && config.startsAtBottom && angle <= config.bottom)
    return { state: { ...previous, phase: 'bottom', startedAt: t, minAngle: angle }, event: 'started' }

  if (previous.phase === 'waiting')
    return { state: angle >= config.top ? { ...previous, phase: 'top' } : previous }

  if (previous.phase === 'top') {
    if (angle >= config.top - config.hysteresis) return { state: previous }
    return { state: { ...previous, phase: 'descending', startedAt: t, minAngle: angle }, event: 'started' }
  }

  const state = { ...previous, minAngle: Math.min(previous.minAngle, angle) }

  if (state.phase === 'descending') {
    if (angle <= config.bottom) return { state: { ...state, phase: 'bottom' } }
    if (angle >= config.top) return { state: { ...state, phase: 'top' }, event: 'partial' }
    return { state }
  }

  if (angle >= config.top) {
    if (t - state.startedAt < config.minDuration) return { state: { ...state, phase: 'top' } }
    return { state: { ...state, phase: 'top', count: state.count + 1 }, event: 'completed' }
  }
  if (state.phase === 'bottom' && angle >= config.bottom + config.hysteresis)
    return { state: { ...state, phase: 'ascending' } }
  if (state.phase === 'ascending' && angle <= config.bottom) return { state: { ...state, phase: 'bottom' } }
  return { state }
}

export const resetPhase = (state: RepState): RepState => ({ ...initialRepState, count: state.count })
