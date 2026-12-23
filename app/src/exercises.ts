import bench from '../../engine/rules/bench.json'
import curl from '../../engine/rules/curl.json'
import deadlift from '../../engine/rules/deadlift.json'
import lunge from '../../engine/rules/lunge.json'
import press from '../../engine/rules/press.json'
import pullup from '../../engine/rules/pullup.json'
import pushup from '../../engine/rules/pushup.json'
import squat from '../../engine/rules/squat.json'
import type { ExerciseId, ExerciseRules } from './engine/rules.ts'

export const exercises: Record<ExerciseId, ExerciseRules> = {
  squat: squat as ExerciseRules,
  pullup: pullup as ExerciseRules,
  bench: bench as ExerciseRules,
  pushup: pushup as ExerciseRules,
  lunge: lunge as ExerciseRules,
  deadlift: deadlift as ExerciseRules,
  press: press as ExerciseRules,
  curl: curl as ExerciseRules,
}

export const exerciseList = Object.values(exercises)
