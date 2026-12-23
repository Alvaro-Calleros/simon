import { ema, jointAngle, leanFromVertical, type Point } from './angles.ts'
import { initialRepState, resetPhase, step, type Phase, type RepConfig } from './reps.ts'
import {
  evaluateRep, matchesSignature, type ExerciseRules, type FeatureName, type Features, type MainJoint, type Ranges, type RepResult,
} from './rules.ts'

export type Landmark = readonly [x: number, y: number, visibility: number]
export type Side = 'left' | 'right'

const LEFT = { shoulder: 11, elbow: 13, wrist: 15, hip: 23, knee: 25, ankle: 27, mouth: 9 }
type Joint = keyof typeof LEFT

const MAIN_JOINTS = {
  knee: ['hip', 'knee', 'ankle'],
  hip: ['shoulder', 'hip', 'knee'],
  elbow: ['shoulder', 'elbow', 'wrist'],
  shoulder: ['hip', 'shoulder', 'elbow'],
} as const satisfies Record<MainJoint, readonly Joint[]>

const MIN_VISIBILITY = 0.5
const SIDE_SWITCH_MARGIN = 0.15
const SMOOTHING_TAU = 0.08
const LOST_POSE_TIMEOUT = 1

const jointIndex = (side: Side, joint: Joint) => LEFT[joint] + (side === 'left' ? 0 : 1)

export const mainJointIndexes = (joint: MainJoint, side: Side) =>
  MAIN_JOINTS[joint].map((name) => jointIndex(side, name))

export type FrameResult = {
  side: Side
  angle?: number
  phase: Phase
  count: number
  cue?: string
  rep?: RepResult
  /** This frame ended a rep that was too short to count. */
  partial: boolean
}

const mapFeatures = <T>(features: Features, map: (name: FeatureName, value: number) => T) =>
  Object.fromEntries(
    Object.entries(features).map(([name, value]) => [name, map(name as FeatureName, value)]),
  ) as Record<FeatureName, T>

const computeFeatures = (landmarks: readonly Landmark[], side: Side): Features => {
  const at = (joint: Joint): Point => {
    const [x, y] = landmarks[jointIndex(side, joint)]
    return [x, y]
  }
  const [shoulder, elbow, wrist, hip, knee, ankle, mouth] = [
    at('shoulder'), at('elbow'), at('wrist'), at('hip'), at('knee'), at('ankle'), at('mouth'),
  ]
  const [otherAnkleX] = landmarks[jointIndex(side === 'left' ? 'right' : 'left', 'ankle')]
  const thigh = Math.hypot(hip[0] - knee[0], hip[1] - knee[1]) || 1
  const trunk = Math.hypot(shoulder[0] - hip[0], shoulder[1] - hip[1]) || 1
  return {
    knee: jointAngle(hip, knee, ankle),
    hip: jointAngle(shoulder, hip, knee),
    elbow: jointAngle(shoulder, elbow, wrist),
    shoulder: jointAngle(hip, shoulder, elbow),
    trunk_vs_vertical: leanFromVertical(shoulder, hip),
    forearm_vs_vertical: leanFromVertical(wrist, elbow),
    arm_vs_vertical: leanFromVertical(shoulder, wrist),
    hip_depth: (hip[1] - knee[1]) / thigh,
    chin_height: (wrist[1] - mouth[1]) / trunk,
    hand_height: (shoulder[1] - wrist[1]) / trunk,
    stride: Math.abs(ankle[0] - otherAnkleX) / trunk,
    wrist_y: wrist[1],
    shoulder_y: shoulder[1],
  }
}

/** Port of engine/simon_engine/session.py. Change both together: the fixtures catch any drift. */
export class ExerciseTracker {
  readonly reps: RepResult[] = []
  matches = 0
  partials = 0
  private readonly rules: ExerciseRules
  private readonly config: RepConfig
  private state = initialRepState
  private side: Side = 'left'
  private features?: Features
  private ranges?: Ranges
  private lastSeen?: number
  private cue?: string

  constructor(rules: ExerciseRules) {
    this.rules = rules
    const { top, bottom, starts } = rules.rep_angle
    this.config = { top, bottom, hysteresis: 10, minDuration: 0.5, startsAtBottom: starts === 'bottom' }
  }

  update(landmarks: readonly Landmark[] | null, t: number): FrameResult {
    if (this.lastSeen !== undefined && t - this.lastSeen > LOST_POSE_TIMEOUT) {
      this.state = resetPhase(this.state)
      this.features = undefined
    }
    if (!landmarks || !this.pickSide(landmarks)) return this.result()

    const dt = this.lastSeen === undefined ? 0 : t - this.lastSeen
    const previous = this.features
    const features = mapFeatures(computeFeatures(landmarks, this.side), (name, value) =>
      ema(previous?.[name], value, dt, SMOOTHING_TAU),
    )
    this.features = features
    this.lastSeen = t

    const angle = features[this.rules.rep_angle.joint]
    const { state, event } = step(this.state, angle, t, this.config)
    this.state = state

    const ranges = event === 'started' ? undefined : this.ranges
    this.ranges = mapFeatures(features, (name, value) => [
      Math.min(ranges?.[name][0] ?? value, value),
      Math.max(ranges?.[name][1] ?? value, value),
    ])

    if (event === 'partial') {
      this.partials += 1
      this.cue = this.rules.partial_message
      return { ...this.result(angle), partial: true }
    }
    if (event !== 'completed') return this.result(angle)

    const rep = evaluateRep(this.rules.checks, this.ranges, {
      number: state.count,
      duration: t - state.startedAt,
      minAngle: state.minAngle,
    })
    this.reps.push(rep)
    if (matchesSignature(this.rules.signature, this.ranges)) this.matches += 1
    this.cue = rep.messages[0] ?? 'Good rep'
    return this.result(angle, rep)
  }

  private pickSide(landmarks: readonly Landmark[]) {
    const visibility = (side: Side) =>
      Math.min(...mainJointIndexes(this.rules.rep_angle.joint, side).map((index) => landmarks[index][2]))
    const other = this.side === 'left' ? 'right' : 'left'
    if (visibility(other) > visibility(this.side) + SIDE_SWITCH_MARGIN) {
      this.side = other
      this.features = undefined
    }
    return visibility(this.side) >= MIN_VISIBILITY
  }

  private result(angle?: number, rep?: RepResult): FrameResult {
    return { side: this.side, angle, phase: this.state.phase, count: this.state.count, cue: this.cue, rep, partial: false }
  }
}
