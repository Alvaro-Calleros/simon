import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { ExerciseDetector } from './detect.ts'
import type { ExerciseId, ExerciseRules } from './rules.ts'
import { ExerciseTracker, type Landmark } from './session.ts'

type Frame = { t: number; landmarks: Landmark[] | null }
type Expected = {
  exercise: ExerciseId
  partials: number
  counts: Record<ExerciseId, [count: number, matches: number]>
  reps: { number: number; score: number; failed: string[]; min_angle: number }[]
  trace: [phase: string, count: number, angle: number | null, cue: string | null, suggestion: ExerciseId | null][]
}

const readJson = <T>(path: string): T => JSON.parse(readFileSync(new URL(`../../../engine/${path}`, import.meta.url), 'utf8'))

const allRules = readdirSync(new URL('../../../engine/rules', import.meta.url))
  .sort()
  .map((file) => readJson<ExerciseRules>(`rules/${file}`))

const contract = readJson<Record<string, Expected>>('tests/fixtures/expected.json')

for (const [name, expected] of Object.entries(contract)) {
  test(`matches the Python engine on ${name}`, () => {
    const tracker = new ExerciseTracker(readJson<ExerciseRules>(`rules/${expected.exercise}.json`))
    const detector = new ExerciseDetector(allRules)
    const frames = readJson<Frame[]>(`tests/fixtures/${name}.json`)
    assert.equal(frames.length, expected.trace.length)

    frames.forEach((frame, i) => {
      const result = tracker.update(frame.landmarks, frame.t)
      const [phase, count, angle, cue, suggestion] = expected.trace[i]
      detector.update(frame.landmarks, frame.t)
      assert.equal(detector.suggestion ?? null, suggestion, `frame ${i}`)
      assert.deepEqual([result.phase, result.count, result.cue ?? null], [phase, count, cue], `frame ${i}`)
      if (angle === null) assert.equal(result.angle, undefined, `frame ${i}`)
      else assert.ok(Math.abs(result.angle! - angle) < 0.001, `frame ${i}: ${result.angle} vs ${angle}`)
    })

    assert.equal(tracker.partials, expected.partials)
    const counts = [...detector.trackers].map(([exercise, each]) => [exercise, [each.reps.length, each.matches]])
    assert.deepEqual(Object.fromEntries(counts), expected.counts)
    assert.deepEqual(
      tracker.reps.map(({ number, score, failed }) => ({ number, score, failed })),
      expected.reps.map(({ number, score, failed }) => ({ number, score, failed })),
    )
    tracker.reps.forEach((rep, i) => assert.ok(Math.abs(rep.minAngle - expected.reps[i].min_angle) <= 0.11))
  })
}
