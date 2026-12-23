import Ionicons from '@expo/vector-icons/Ionicons'
import { useCameraPermissions } from 'expo-camera'
import { useKeepAwake } from 'expo-keep-awake'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ActivityIndicator, BackHandler, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Coach } from '../coach.ts'
import { Button } from '../components/ui.tsx'
import { ExerciseDetector } from '../engine/detect.ts'
import type { ExerciseId, RepResult } from '../engine/rules.ts'
import { ExerciseTracker, mainJointIndexes, type FrameResult } from '../engine/session.ts'
import { exerciseList, exercises } from '../exercises.ts'
import { PoseView } from '../pose/PoseView'
import type { PoseHandle, PoseMessage, PoseSource, PoseStatus } from '../pose/protocol.ts'
import type { Session, WorkoutSet } from '../sessions.ts'
import { colors, radius, spacing } from '../theme.ts'
import { useVoice } from '../useVoice.ts'

export type Selection = ExerciseId | 'auto'

type Props = {
  selection: Selection
  source: PoseSource
  onSave: (session: Session) => void
  onClose: (session?: Session) => void
}
type Phase = 'paused' | 'countdown' | 'recording' | 'review'
type Hud = { count: number; exercise?: ExerciseId; angle?: number; cue?: string }
type Candidate = { exercise: ExerciseId; reps: RepResult[]; incomplete: number }

const COUNTDOWN_SECONDS = 5
const SPOKEN_COUNTDOWN = 3
const emptyHud: Hud = { count: 0 }

const createRecorder = (selection: Selection) =>
  selection === 'auto' ? new ExerciseDetector(exerciseList) : new ExerciseTracker(exercises[selection])

const repCount = (count: number) => `${count} ${count === 1 ? 'rep' : 'reps'}`

/** Exercises that counted something, the suggested one first. */
const rankCandidates = ({ trackers, suggestion }: ExerciseDetector): Candidate[] =>
  [...trackers]
    .filter(([, tracker]) => tracker.reps.length)
    .sort(([a, trackerA], [b, trackerB]) =>
      Number(b === suggestion) - Number(a === suggestion) || trackerB.matches - trackerA.matches,
    )
    .map(([exercise, tracker]) => ({ exercise, reps: tracker.reps, incomplete: tracker.partials }))

export const WorkoutScreen = (props: Props) => {
  const [permission, requestPermission] = useCameraPermissions()
  const needsCamera = props.source === 'camera' && Platform.OS !== 'web'

  useEffect(() => {
    if (needsCamera && permission?.status === 'undetermined') void requestPermission()
  }, [needsCamera, permission?.status, requestPermission])

  if (!needsCamera || permission?.granted) return <Workout {...props} />
  if (!permission || permission.status === 'undetermined') return <View style={styles.screen} />
  return (
    <View style={[styles.screen, styles.centered]}>
      <Text style={styles.notice}>Simon needs the camera to count your reps.</Text>
      {permission.canAskAgain ? (
        <Button label="Allow camera" onPress={requestPermission} />
      ) : (
        <Button label="Open settings" onPress={() => Linking.openSettings()} />
      )}
      <Button label="Go back" variant="secondary" onPress={() => props.onClose()} />
    </View>
  )
}

const Workout = ({ selection: initialSelection, source, onSave, onClose }: Props) => {
  useKeepAwake(undefined, { suppressDeactivateWarnings: true })
  const insets = useSafeAreaInsets()
  const pose = useRef<PoseHandle>(null)
  const recorder = useRef(createRecorder(initialSelection))
  const coach = useRef(new Coach(initialSelection === 'auto'))
  const highlighted = useRef('')
  const time = useRef<{ first: number; last: number }>(undefined)
  const session = useRef<Session>(undefined)
  const [selection, setSelection] = useState(initialSelection)
  const [phase, setPhase] = useState<Phase>(source === 'video' ? 'recording' : 'paused')
  const [countdown, setCountdown] = useState(COUNTDOWN_SECONDS)
  const [candidates, setCandidates] = useState<Candidate[]>([])
  const [sets, setSets] = useState<WorkoutSet[]>([])
  const [notice, setNotice] = useState<string>()
  const [status, setStatus] = useState<PoseStatus>('loading')
  const [error, setError] = useState<string>()
  const [attempt, setAttempt] = useState(0)
  const [hud, setHud] = useState(emptyHud)
  const { muted, toggleMuted, speak } = useVoice(source === 'camera')

  const saveSet = useCallback(({ exercise, reps, incomplete }: Candidate) => {
    const { first, last } = time.current ?? { first: 0, last: 0 }
    const finishedAt = Date.now()
    const previous = session.current
    const next = {
      id: previous?.id ?? String(finishedAt),
      finishedAt,
      sets: [...(previous?.sets ?? []), { exercise, seconds: Math.round(last - first), reps, incomplete }],
    }
    session.current = next
    setSets(next.sets)
    setNotice(`Saved: ${exercises[exercise].name}, ${repCount(reps.length)}`)
    setPhase('paused')
    speak(`Set saved, ${repCount(reps.length)}`)
    onSave(next)
  }, [onSave, speak])

  const discardSet = useCallback((reason: string) => {
    setNotice(reason)
    setPhase('paused')
    speak(reason)
  }, [speak])

  const pause = useCallback(() => {
    pose.current?.send({ type: 'detect', on: false })
    if (recorder.current instanceof ExerciseDetector) {
      const ranked = rankCandidates(recorder.current)
      if (!ranked.length) return discardSet('No full rep in that set, so nothing was saved.')
      setCandidates(ranked)
      return setPhase('review')
    }
    const { reps, partials } = recorder.current
    if (!reps.length || selection === 'auto') return discardSet('No full rep in that set, so nothing was saved.')
    saveSet({ exercise: selection, reps, incomplete: partials })
  }, [saveSet, discardSet, selection])

  const startCountdown = () => {
    setNotice(undefined)
    setCountdown(COUNTDOWN_SECONDS)
    setPhase('countdown')
    // Detection starts now so the skeleton shows whether the body is in frame. Nothing is counted yet.
    pose.current?.send({ type: 'highlight', joints: [] })
    pose.current?.send({ type: 'detect', on: true })
  }

  const cancelCountdown = () => {
    pose.current?.send({ type: 'detect', on: false })
    setPhase('paused')
  }

  useEffect(() => {
    if (phase !== 'countdown') return
    if (countdown <= SPOKEN_COUNTDOWN) speak(String(countdown))
    const timer = setTimeout(() => {
      if (countdown > 1) return setCountdown(countdown - 1)
      speak('Go')
      recorder.current = createRecorder(selection)
      coach.current = new Coach(selection === 'auto')
      time.current = undefined
      highlighted.current = ''
      setHud(emptyHud)
      setPhase('recording')
    }, 1000)
    return () => clearTimeout(timer)
  }, [phase, countdown, selection, speak])

  const onMessage = useCallback((message: PoseMessage) => {
    if (message.type === 'status') return setStatus(message.status)
    if (message.type === 'error') {
      if (phase === 'recording' && source === 'camera') pause()
      if (phase === 'countdown') setPhase('paused')
      return setError(message.message)
    }
    if (phase !== 'recording') return

    time.current = { first: time.current?.first ?? message.t, last: message.t }
    const result: FrameResult & { exercise?: ExerciseId } = recorder.current.update(message.landmarks, message.t)
    const exercise = selection === 'auto' ? result.exercise : selection
    if (exercise && highlighted.current !== `${exercise} ${result.side}`) {
      highlighted.current = `${exercise} ${result.side}`
      pose.current?.send({ type: 'highlight', joints: mainJointIndexes(exercises[exercise].rep_angle.joint, result.side) })
    }
    const rules = exercise && exercises[exercise]
    const phrase = coach.current.next({ ...result, name: rules?.name, partialMessage: rules?.partial_message })
    if (phrase) speak(phrase)
    const next = { count: result.count, exercise, angle: result.angle && Math.round(result.angle), cue: result.cue }
    setHud((current) =>
      current.count === next.count && current.exercise === next.exercise && current.angle === next.angle && current.cue === next.cue
        ? current
        : next,
    )
  }, [phase, source, selection, pause, speak])

  const finish = useCallback(() => {
    if (source === 'video' && !(recorder.current instanceof ExerciseDetector) && selection !== 'auto' && recorder.current.reps.length)
      saveSet({ exercise: selection, reps: recorder.current.reps, incomplete: recorder.current.partials })
    onClose(session.current)
  }, [source, selection, saveSet, onClose])

  useEffect(() => {
    if (Platform.OS !== 'android') return
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (phase === 'countdown') cancelCountdown()
      else if (phase === 'recording' && source === 'camera') pause()
      else if (phase !== 'review') finish()
      return true
    })
    return () => subscription.remove()
  }, [phase, source, pause, finish])

  const retry = () => {
    highlighted.current = ''
    setError(undefined)
    setStatus('loading')
    setAttempt((current) => current + 1)
  }

  const hasReps = sets.length > 0 || (source === 'video' && hud.count > 0)

  if (error && phase !== 'review')
    return (
      <View style={[styles.screen, styles.centered]}>
        {notice && <Text style={styles.notice}>{notice}</Text>}
        <Text style={styles.notice}>{error}</Text>
        <Button label="Try again" onPress={retry} />
        <Button label={hasReps ? 'Finish' : 'Go back'} variant="secondary" onPress={finish} />
      </View>
    )

  const recording = phase === 'recording' && (status === 'running' || status === 'ended')
  const exerciseName = hud.exercise && exercises[hud.exercise].name
  const hint = selection === 'auto' ? 'Record a set and Simon will suggest the exercise. Keep your whole body in frame.' : exercises[selection].camera_hint
  const recordingBanner = () => {
    if (status === 'running' && hud.angle === undefined) return 'Step back until your body is in frame'
    if (selection === 'auto' && !hud.exercise) return 'Do a full rep so Simon can tell the exercise'
    return hud.cue
  }
  const banner = recording ? recordingBanner() : undefined

  return (
    <View style={styles.screen}>
      <PoseView key={attempt} ref={pose} source={source} onMessage={onMessage} />
      {status === 'loading' && (
        <View style={[StyleSheet.absoluteFill, styles.centered]} pointerEvents="none">
          <ActivityIndicator color="#fff" size="large" />
          <Text style={styles.notice}>Loading pose model</Text>
        </View>
      )}
      {phase === 'countdown' && (
        <View style={[StyleSheet.absoluteFill, styles.centered]} pointerEvents="none">
          <Text style={styles.countdown}>{countdown}</Text>
        </View>
      )}
      {recording && (
        <View style={[styles.top, { top: insets.top + spacing.sm }]} pointerEvents="none">
          <View style={styles.counter}>
            <Text style={styles.count}>{hud.count}</Text>
            <Text style={styles.label}>
              {selection === 'auto' ? (exerciseName ? `Looks like ${exerciseName}` : 'Auto-detect') : exercises[selection].name}
            </Text>
          </View>
          {hud.angle !== undefined && hud.exercise && (
            <View style={styles.angle}>
              <Text style={styles.angleValue}>{hud.angle}°</Text>
              <Text style={styles.label}>{exercises[hud.exercise].rep_angle.joint}</Text>
            </View>
          )}
        </View>
      )}
      <View style={[styles.bottom, { bottom: insets.bottom + spacing.md }]} pointerEvents="box-none">
        {banner && <Text style={styles.cue}>{banner}</Text>}

        {source === 'video' && <Button label={hasReps ? 'Finish' : 'Go back'} onPress={finish} />}

        {phase === 'recording' && source === 'camera' && (
          <View style={styles.controls}>
            <Button label="Pause" icon="pause" onPress={pause} style={styles.control} />
            <VoiceButton muted={muted} onPress={toggleMuted} />
          </View>
        )}

        {phase === 'countdown' && (
          <>
            <Text style={styles.cue}>Get into position</Text>
            <Button label="Cancel" variant="secondary" onPress={cancelCountdown} />
          </>
        )}

        {phase === 'review' && (
          <ReviewPanel
            candidates={candidates}
            suggestion={recorder.current instanceof ExerciseDetector ? recorder.current.suggestion : undefined}
            onConfirm={saveSet}
            onDiscard={() => discardSet('Set discarded.')}
          />
        )}

        {phase === 'paused' && (
          <View style={styles.panel}>
            {notice && <Text style={styles.panelTitle}>{notice}</Text>}
            {sets.length > 0 && (
              <Text style={styles.label}>
                {sets.length} {sets.length === 1 ? 'set' : 'sets'} saved, {repCount(sets.reduce((sum, set) => sum + set.reps.length, 0))}
              </Text>
            )}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              <Chip label="Auto-detect" selected={selection === 'auto'} onPress={() => setSelection('auto')} />
              {exerciseList.map(({ exercise, name }) => (
                <Chip key={exercise} label={name} selected={selection === exercise} onPress={() => setSelection(exercise)} />
              ))}
            </ScrollView>
            <Text style={styles.label}>{hint}</Text>
            <Button label={sets.length ? 'Record next set' : 'Record'} icon="videocam" disabled={status !== 'running'} onPress={startCountdown} />
            <View style={styles.controls}>
              <Button label="Flip" icon="camera-reverse" variant="secondary" disabled={status !== 'running'} onPress={() => pose.current?.send({ type: 'flip' })} style={styles.control} />
              <Button label={sets.length ? 'Finish' : 'Go back'} variant="secondary" onPress={finish} style={styles.control} />
              <VoiceButton muted={muted} onPress={toggleMuted} />
            </View>
          </View>
        )}
      </View>
    </View>
  )
}

const VoiceButton = ({ muted, onPress }: { muted: boolean; onPress: () => void }) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={muted ? 'Turn voice on' : 'Turn voice off'}
    onPress={onPress}
    style={({ pressed }) => [styles.voice, pressed && styles.pressed]}
  >
    <Ionicons name={muted ? 'volume-mute' : 'volume-high'} size={22} color={muted ? colors.muted : colors.accent} />
  </Pressable>
)

type ReviewProps = {
  candidates: Candidate[]
  suggestion?: ExerciseId
  onConfirm: (candidate: Candidate) => void
  onDiscard: () => void
}

const ReviewPanel = ({ candidates, suggestion, onConfirm, onDiscard }: ReviewProps) => {
  const suggested = candidates.find(({ exercise }) => exercise === suggestion)
  const others = candidates.filter((candidate) => candidate !== suggested)
  const describe = ({ exercise, reps }: Candidate) => `${exercises[exercise].name}, ${repCount(reps.length)}`
  return (
    <View style={styles.panel}>
      <Text style={styles.panelTitle}>
        {suggested ? `Looks like ${describe(suggested)}. Correct?` : 'Which exercise was that?'}
      </Text>
      {suggested && <Button label="Yes, save set" icon="checkmark" onPress={() => onConfirm(suggested)} />}
      {others.length > 0 && (
        <>
          {suggested && <Text style={styles.label}>No, it was:</Text>}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {others.map((candidate) => (
              <Chip key={candidate.exercise} label={describe(candidate)} onPress={() => onConfirm(candidate)} />
            ))}
          </ScrollView>
        </>
      )}
      <Button label="Discard set" variant="secondary" onPress={onDiscard} />
    </View>
  )
}

const Chip = ({ label, selected = false, onPress }: { label: string; selected?: boolean; onPress: () => void }) => (
  <Pressable
    accessibilityRole="button"
    accessibilityState={{ selected }}
    onPress={onPress}
    style={({ pressed }) => [styles.chip, selected && styles.chipSelected, pressed && styles.pressed]}
  >
    <Text style={[styles.chipLabel, selected && styles.chipLabelSelected]}>{label}</Text>
  </Pressable>
)

const panel = { backgroundColor: 'rgba(11,18,32,0.78)', borderRadius: radius, paddingHorizontal: spacing.md, paddingVertical: spacing.sm }

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.camera },
  centered: { alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.lg },
  notice: { color: '#fff', fontSize: 17, lineHeight: 24, textAlign: 'center' },
  countdown: { color: '#fff', fontSize: 180, lineHeight: 200, fontWeight: '800', fontVariant: ['tabular-nums'] },
  top: { position: 'absolute', left: spacing.md, right: spacing.md, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  counter: { ...panel, minWidth: 120 },
  count: { color: '#fff', fontSize: 104, lineHeight: 110, fontWeight: '800', fontVariant: ['tabular-nums'] },
  angle: { ...panel, alignItems: 'flex-end' },
  angleValue: { color: '#fff', fontSize: 34, fontWeight: '700', fontVariant: ['tabular-nums'] },
  label: { color: '#C6D0E0', fontSize: 15, lineHeight: 21 },
  bottom: { position: 'absolute', left: spacing.md, right: spacing.md, gap: spacing.md },
  cue: { ...panel, color: '#fff', fontSize: 26, lineHeight: 32, fontWeight: '700', textAlign: 'center', overflow: 'hidden' },
  panel: { ...panel, paddingVertical: spacing.md, gap: spacing.md },
  panelTitle: { color: '#fff', fontSize: 19, lineHeight: 26, fontWeight: '700' },
  controls: { flexDirection: 'row', gap: spacing.sm },
  control: { flex: 1 },
  voice: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentSoft },
  chips: { gap: spacing.sm },
  chip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: 999, borderWidth: 1, borderColor: '#5F6E84' },
  chipSelected: { backgroundColor: '#fff', borderColor: '#fff' },
  chipLabel: { color: '#fff', fontSize: 15, fontWeight: '600' },
  chipLabelSelected: { color: colors.ink },
  pressed: { opacity: 0.7 },
})
