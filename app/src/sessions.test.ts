import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formScore, sessionReps, summarizeDay, upgradeSession, upsertSession, type Session } from './sessions.ts'

const rep = (number: number, score: number) => ({ number, score, duration: 2, minAngle: 80, failed: [], messages: [] })
const finishedAt = new Date(2026, 11, 23, 10).getTime()
const workout: Session = {
  id: 'a',
  finishedAt,
  sets: [
    { exercise: 'squat', seconds: 20, reps: [rep(1, 100), rep(2, 50)] },
    { exercise: 'curl', seconds: 10, reps: [rep(1, 0)] },
  ],
}

test('history saved before sets existed still opens', () => {
  const old = { id: 'x', finishedAt, exercise: 'bench' as const, seconds: 9, reps: [rep(1, 100)] }
  assert.deepEqual(upgradeSession(old), { id: 'x', finishedAt, sets: [{ exercise: 'bench', seconds: 9, reps: [rep(1, 100)] }] })
  assert.equal(upgradeSession(workout), workout)
})

test('saving after every set updates the same workout', () => {
  const other = { ...workout, id: 'b' }
  const longer = { ...workout, sets: [...workout.sets, workout.sets[0]] }
  assert.deepEqual(upsertSession([other, workout], longer), [longer, other])
})

test('scores and day summary add up every set', () => {
  assert.equal(formScore(sessionReps(workout)), 50)
  assert.equal(formScore([]), 0)
  assert.deepEqual(summarizeDay([workout], new Date(2026, 11, 23, 22)), { exercises: 2, reps: 3, score: 50 })
  assert.equal(summarizeDay([workout], new Date(2026, 11, 24)).reps, 0)
})
