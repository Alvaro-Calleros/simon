import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { Button, Card, Heading, Muted, SessionList, Stat, Title } from '../components/ui.tsx'
import { exerciseList } from '../exercises.ts'
import type { PoseSource } from '../pose/protocol.ts'
import { summarizeDay, type Session } from '../sessions.ts'
import { colors, spacing } from '../theme.ts'
import type { Selection } from './WorkoutScreen.tsx'

type SessionsProps = { sessions: Session[]; onOpen: (session: Session) => void }
type StartProps = { onStart: (selection: Selection, source: PoseSource) => void }

export const HomeScreen = ({ sessions, onOpen, onTrain }: SessionsProps & { onTrain: () => void }) => {
  const today = summarizeDay(sessions)
  return (
    <>
      <Title>Today</Title>
      <Card>
        <Text style={styles.bigNumber}>{today.reps}</Text>
        <Muted>{today.reps === 1 ? 'rep' : 'total reps'}</Muted>
        <View style={styles.stats}>
          <Stat value={today.exercises} label={today.exercises === 1 ? 'exercise' : 'exercises'} />
          <Stat value={today.reps ? today.score : '–'} label="average form" />
        </View>
      </Card>
      <Heading>Recent sessions</Heading>
      {sessions.length ? (
        <SessionList sessions={sessions.slice(0, 5)} onOpen={onOpen} />
      ) : (
        <Card>
          <Muted>Your sets will show up here. Prop up your phone and do your first one.</Muted>
          <Button label="Choose an exercise" onPress={onTrain} />
        </Card>
      )}
    </>
  )
}

export const TrainScreen = ({ onStart }: StartProps) => (
  <>
    <Title>Train</Title>
    <Card>
      <Heading>New session</Heading>
      <Muted>Record the sets you want checked, pause in between, and switch exercises whenever you like. It all saves as one workout.</Muted>
      <Button label="New session" icon="add" onPress={() => onStart('auto', 'camera')} style={styles.newSession} />
    </Card>
    <Heading>Or start with one exercise</Heading>
    {exerciseList.map((rules) => (
      <Card key={rules.exercise}>
        <Heading>{rules.name}</Heading>
        <Muted>{rules.camera_hint}</Muted>
        <View style={styles.actions}>
          <Button label="Live" icon="videocam" onPress={() => onStart(rules.exercise, 'camera')} style={styles.action} />
          <Button label="Video" icon="film-outline" variant="secondary" onPress={() => onStart(rules.exercise, 'video')} style={styles.action} />
        </View>
      </Card>
    ))}
  </>
)

export const HistoryScreen = ({ sessions, onOpen }: SessionsProps) => (
  <>
    <Title>History</Title>
    {sessions.length ? (
      <SessionList sessions={sessions} onOpen={onOpen} />
    ) : (
      <Card><Muted>No workouts yet. Every set you record is saved here.</Muted></Card>
    )}
  </>
)

export const MoreScreen = ({ sessions, onClear }: { sessions: Session[]; onClear: () => void }) => {
  const [confirming, setConfirming] = useState(false)
  return (
    <>
      <Title>More</Title>
      <Card>
        <Heading>Get a good reading</Heading>
        <Muted>Keep the phone still and step back until every joint you train is in frame. Good light helps more than a good camera.</Muted>
      </Card>
      <Card>
        <Heading>Your video stays here</Heading>
        <Muted>Simon reads your movement on the phone. Video is never uploaded or saved. You need internet to load the pose model.</Muted>
      </Card>
      {sessions.length > 0 && (
        <Card>
          <Heading>History</Heading>
          <Muted>{confirming ? 'This deletes every saved session and cannot be undone.' : `${sessions.length} saved on this phone.`}</Muted>
          {confirming ? (
            <View style={styles.actions}>
              <Button label="Keep" variant="secondary" onPress={() => setConfirming(false)} style={styles.action} />
              <Button label="Delete all" onPress={onClear} style={[styles.action, styles.danger]} />
            </View>
          ) : (
            <Button label="Delete history" variant="secondary" onPress={() => setConfirming(true)} />
          )}
        </Card>
      )}
    </>
  )
}

const styles = StyleSheet.create({
  bigNumber: { fontSize: 72, lineHeight: 78, fontWeight: '800', color: colors.accent, fontVariant: ['tabular-nums'] },
  stats: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.line, marginTop: spacing.sm, paddingTop: spacing.md },
  newSession: { marginTop: spacing.sm },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  action: { flex: 1 },
  danger: { backgroundColor: colors.warning },
})
