import { StyleSheet, Text, View } from 'react-native'
import { Button, Card, formatDate, Heading, Muted, sessionTitle, Stat, Title } from '../components/ui.tsx'
import { exercises } from '../exercises.ts'
import { countCorrections, formScore, sessionReps, type Session, type WorkoutSet } from '../sessions.ts'
import { colors, spacing } from '../theme.ts'

const formatTime = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

export const ResultScreen = ({ session, onClose }: { session: Session; onClose: () => void }) => {
  const reps = sessionReps(session)
  const seconds = session.sets.reduce((sum, set) => sum + set.seconds, 0)
  return (
    <>
      <View>
        <Title>{sessionTitle(session)}</Title>
        <Muted>{formatDate(session.finishedAt)}</Muted>
      </View>
      <Card style={styles.stats}>
        <Stat value={reps.length} label={reps.length === 1 ? 'rep' : 'reps'} />
        <Stat value={formScore(reps)} label="form" />
        <Stat value={formatTime(seconds)} label="time" />
      </Card>
      {session.sets.map((set, index) => (
        <SetCard key={index} set={set} number={index + 1} />
      ))}
      <Muted>The angle is your lowest point in each rep. Smaller means a fuller bend.</Muted>
      <Button label="Done" onPress={onClose} />
    </>
  )
}

const SetCard = ({ set, number }: { set: WorkoutSet; number: number }) => {
  const corrections = countCorrections(set.reps)
  const { name, partial_message, rep_angle } = exercises[set.exercise]
  const incomplete = set.incomplete ?? 0
  return (
    <Card>
      <View>
        <Heading>Set {number}: {name}</Heading>
        <Muted>
          {set.reps.length} {set.reps.length === 1 ? 'rep' : 'reps'}{incomplete > 0 && `, ${incomplete} incomplete`}
        </Muted>
      </View>
      <View style={styles.row}>
        <Text style={[styles.number, styles.columnLabel]}>Rep</Text>
        <Text style={[styles.metric, styles.columnLabel]}>Speed</Text>
        <Text style={[styles.metric, styles.columnLabel]}>{rep_angle.joint[0].toUpperCase() + rep_angle.joint.slice(1)}</Text>
        <Text style={[styles.formLabel, styles.columnLabel]}>Form</Text>
      </View>
      {set.reps.map((rep) => (
        <View key={rep.number} style={styles.row}>
          <Text style={styles.number}>{rep.number}</Text>
          <Text style={styles.metric}>{rep.duration.toFixed(1)} s</Text>
          <Text style={styles.metric}>{Math.round(rep.minAngle)}°</Text>
          <View style={styles.track}>
            <View style={[styles.bar, { width: `${rep.score}%` }, rep.score < 100 && styles.barWarning]} />
          </View>
          <Text style={styles.score}>{rep.score}</Text>
        </View>
      ))}
      <View style={styles.corrections}>
        {corrections.map(([message, count]) => (
          <View key={message} style={styles.row}>
            <Text style={styles.message}>{message}</Text>
            <Muted>{count} of {set.reps.length} reps</Muted>
          </View>
        ))}
        {!corrections.length && <Muted>Every counted rep passed the form checks.</Muted>}
        {incomplete > 0 && (
          <View style={styles.row}>
            <Text style={styles.message}>{partial_message}</Text>
            <Muted>{incomplete} {incomplete === 1 ? 'time' : 'times'}</Muted>
          </View>
        )}
      </View>
    </Card>
  )
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 28 },
  corrections: { borderTopWidth: 1, borderTopColor: colors.line, marginTop: spacing.xs, paddingTop: spacing.sm },
  message: { flex: 1, fontSize: 16, fontWeight: '600', color: colors.ink },
  columnLabel: { fontSize: 13, fontWeight: '400', color: colors.muted },
  metric: { width: 58, fontSize: 15, color: colors.ink, fontVariant: ['tabular-nums'] },
  formLabel: { flex: 1 },
  number: { width: 28, fontSize: 15, color: colors.muted, fontVariant: ['tabular-nums'] },
  track: { flex: 1, height: 10, borderRadius: 5, backgroundColor: colors.line, overflow: 'hidden' },
  bar: { height: 10, borderRadius: 5, backgroundColor: colors.accent },
  barWarning: { backgroundColor: colors.warning },
  score: { width: 36, textAlign: 'right', fontSize: 15, fontWeight: '600', color: colors.ink, fontVariant: ['tabular-nums'] },
})
