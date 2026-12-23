import type { ExerciseId, RepResult } from './engine/rules.ts'

/** `incomplete` counts reps too short to count. Sets saved before it existed do not have it. */
export type WorkoutSet = { exercise: ExerciseId; seconds: number; reps: RepResult[]; incomplete?: number }
export type Session = { id: string; finishedAt: number; sets: WorkoutSet[] }

/** Before workouts had sets, each session was a single exercise. */
type SingleExerciseSession = WorkoutSet & { id: string; finishedAt: number }

export const upgradeSession = (stored: Session | SingleExerciseSession): Session => {
  if ('sets' in stored) return stored
  const { id, finishedAt, exercise, seconds, reps } = stored
  return { id, finishedAt, sets: [{ exercise, seconds, reps }] }
}

export const upsertSession = (sessions: Session[], session: Session) => [
  session,
  ...sessions.filter(({ id }) => id !== session.id),
]

export const formScore = (reps: RepResult[]) =>
  reps.length ? Math.round(reps.reduce((sum, rep) => sum + rep.score, 0) / reps.length) : 0

export const sessionReps = (session: Session) => session.sets.flatMap((set) => set.reps)

export const summarizeDay = (sessions: Session[], day = new Date()) => {
  const sets = sessions
    .filter((session) => new Date(session.finishedAt).toDateString() === day.toDateString())
    .flatMap((session) => session.sets)
  const reps = sets.flatMap((set) => set.reps)
  return { exercises: new Set(sets.map((set) => set.exercise)).size, reps: reps.length, score: formScore(reps) }
}

export const countCorrections = (reps: RepResult[]) => {
  const counts = new Map<string, number>()
  for (const message of reps.flatMap((rep) => rep.messages)) counts.set(message, (counts.get(message) ?? 0) + 1)
  return [...counts].sort((a, b) => b[1] - a[1])
}
