import type { ExerciseId, ExerciseRules } from './rules.ts'
import { ExerciseTracker, type FrameResult, type Landmark } from './session.ts'

/**
 * Counts the set as every exercise at once and suggests the one whose reps look right. No rep is lost
 * while deciding, and a wrong suggestion can be swapped for another count. Port of engine/simon_engine/detect.py.
 */
export class ExerciseDetector {
  readonly trackers: ReadonlyMap<ExerciseId, ExerciseTracker>
  suggestion?: ExerciseId

  constructor(rules: readonly ExerciseRules[]) {
    this.trackers = new Map(rules.map((each) => [each.exercise, new ExerciseTracker(each)]))
  }

  /** The result of the suggested exercise. Before a suggestion, any result that shows whether a body is in frame. */
  update(landmarks: readonly Landmark[] | null, t: number): FrameResult & { exercise?: ExerciseId } {
    const results = new Map<ExerciseId, FrameResult>()
    for (const [exercise, tracker] of this.trackers) {
      results.set(exercise, tracker.update(landmarks, t))
      const best = this.suggestion ? this.trackers.get(this.suggestion)!.matches : 0
      if (tracker.matches > best) this.suggestion = exercise
    }
    if (this.suggestion) return { ...results.get(this.suggestion)!, exercise: this.suggestion }
    const seen = [...results.values()].find((result) => result.angle !== undefined)
    return { side: seen?.side ?? 'left', angle: seen?.angle, phase: 'waiting', count: 0, partial: false }
  }
}
