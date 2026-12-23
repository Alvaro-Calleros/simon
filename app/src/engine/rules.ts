export type FeatureName =
  | 'knee'
  | 'hip'
  | 'elbow'
  | 'shoulder'
  | 'trunk_vs_vertical'
  | 'forearm_vs_vertical'
  | 'arm_vs_vertical'
  | 'hip_depth'
  | 'chin_height'
  | 'hand_height'
  | 'stride'
  | 'wrist_y'
  | 'shoulder_y'

export type Features = Record<FeatureName, number>
export type Ranges = Record<FeatureName, readonly [min: number, max: number]>

export type Check = { id: string; message: string } & (
  | { type: 'max_angle' | 'reach_angle'; angle: FeatureName; max: number }
  | { type: 'min_angle'; angle: FeatureName; min: number }
  | { type: 'hip_below_knee' | 'chin_above_hands'; tolerance?: number }
)

export type Trait =
  | { feature: FeatureName; low_min?: number; peak_min?: number; peak_max?: number }
  | { still: FeatureName; moving: FeatureName }

export type MainJoint = 'knee' | 'hip' | 'elbow' | 'shoulder'

export type ExerciseId = 'squat' | 'lunge' | 'deadlift' | 'pushup' | 'pullup' | 'bench' | 'press' | 'curl'

export type ExerciseRules = {
  exercise: ExerciseId
  name: string
  camera_view: 'side' | 'front'
  camera_hint: string
  rep_angle: { joint: MainJoint; top: number; bottom: number; starts?: 'bottom' }
  partial_message: string
  checks: Check[]
  signature: Trait[]
}

export type RepResult = {
  number: number
  duration: number
  minAngle: number
  score: number
  failed: string[]
  messages: string[]
}

const checkPasses = (check: Check, ranges: Ranges) => {
  switch (check.type) {
    case 'max_angle':
      return ranges[check.angle][1] <= check.max
    case 'min_angle':
      return ranges[check.angle][0] >= check.min
    case 'reach_angle':
      return ranges[check.angle][0] <= check.max
    case 'hip_below_knee':
      return ranges.hip_depth[1] >= -(check.tolerance ?? 0)
    case 'chin_above_hands':
      return ranges.chin_height[1] >= -(check.tolerance ?? 0)
  }
}

const hasTrait = (trait: Trait, ranges: Ranges) => {
  const travel = (feature: FeatureName) => ranges[feature][1] - ranges[feature][0]
  if ('still' in trait) return travel(trait.still) < travel(trait.moving)
  const [low, peak] = ranges[trait.feature]
  return low >= (trait.low_min ?? -Infinity) && peak >= (trait.peak_min ?? -Infinity) && peak <= (trait.peak_max ?? Infinity)
}

/** Whether a rep moved like the exercise it was counted for. Used only to suggest the exercise. */
export const matchesSignature = (signature: Trait[], ranges: Ranges) => signature.every((trait) => hasTrait(trait, ranges))

const roundTo = (value: number, decimals: number) => Number(value.toFixed(decimals))

export const evaluateRep = (
  checks: Check[],
  ranges: Ranges,
  rep: { number: number; duration: number; minAngle: number },
): RepResult => {
  const failed = checks.filter((check) => !checkPasses(check, ranges))
  return {
    number: rep.number,
    duration: roundTo(rep.duration, 2),
    minAngle: roundTo(rep.minAngle, 1),
    score: checks.length ? Math.round((100 * (checks.length - failed.length)) / checks.length) : 100,
    failed: failed.map((check) => check.id),
    messages: failed.map((check) => check.message),
  }
}
