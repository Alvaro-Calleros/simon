import Ionicons from '@expo/vector-icons/Ionicons'
import type { ComponentProps, ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import { exercises } from '../exercises.ts'
import { formScore, sessionReps, type Session } from '../sessions.ts'
import { colors, radius, spacing } from '../theme.ts'

export type IconName = ComponentProps<typeof Ionicons>['name']

export const Card = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => (
  <View style={[styles.card, style]}>{children}</View>
)

type ButtonProps = { label: string; icon?: IconName; variant?: 'primary' | 'secondary'; disabled?: boolean; onPress: () => void; style?: StyleProp<ViewStyle> }

export const Button = ({ label, icon, variant = 'primary', disabled = false, onPress, style }: ButtonProps) => {
  const color = variant === 'primary' ? '#fff' : colors.accent
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, variant === 'secondary' && styles.secondary, pressed && styles.pressed, disabled && styles.disabled, style]}
    >
      {icon && <Ionicons name={icon} size={18} color={color} />}
      <Text style={[styles.buttonLabel, { color }]}>{label}</Text>
    </Pressable>
  )
}

export const Stat = ({ value, label }: { value: string | number; label: string }) => (
  <View style={styles.stat}>
    <Text style={styles.statValue}>{value}</Text>
    <Text style={styles.muted}>{label}</Text>
  </View>
)

export const Title = ({ children }: { children: ReactNode }) => <Text style={styles.title}>{children}</Text>
export const Heading = ({ children }: { children: ReactNode }) => <Text style={styles.heading}>{children}</Text>
export const Muted = ({ children }: { children: ReactNode }) => <Text style={styles.muted}>{children}</Text>

export const formatDate = (timestamp: number) =>
  new Date(timestamp).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })

export const sessionTitle = (session: Session) =>
  [...new Set(session.sets.map((set) => exercises[set.exercise].name))].join(', ')

export const SessionList = ({ sessions, onOpen }: { sessions: Session[]; onOpen: (session: Session) => void }) => (
  <Card style={styles.list}>
    {sessions.map((session, index) => (
      <Pressable
        key={session.id}
        accessibilityRole="button"
        onPress={() => onOpen(session)}
        style={({ pressed }) => [styles.row, index > 0 && styles.divider, pressed && styles.pressed]}
      >
        <View style={styles.rowText}>
          <Text style={styles.rowTitle}>{sessionTitle(session)}</Text>
          <Muted>{formatDate(session.finishedAt)}, form {formScore(sessionReps(session))}</Muted>
        </View>
        <Text style={styles.rowValue}>{sessionReps(session).length}</Text>
        <Muted>{sessionReps(session).length === 1 ? 'rep' : 'reps'}</Muted>
      </Pressable>
    ))}
  </Card>
)

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius, padding: spacing.md, gap: spacing.sm },
  button: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, minHeight: 48,
    paddingHorizontal: spacing.md, borderRadius: 999, backgroundColor: colors.accent,
  },
  secondary: { backgroundColor: colors.accentSoft },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.4 },
  buttonLabel: { fontSize: 16, fontWeight: '600' },
  stat: { flex: 1 },
  statValue: { fontSize: 34, fontWeight: '700', color: colors.ink, fontVariant: ['tabular-nums'] },
  title: { fontSize: 28, fontWeight: '700', color: colors.ink },
  heading: { fontSize: 18, fontWeight: '700', color: colors.ink },
  muted: { fontSize: 14, lineHeight: 20, color: colors.muted },
  list: { paddingVertical: 0, gap: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.md },
  divider: { borderTopWidth: 1, borderTopColor: colors.line },
  rowText: { flex: 1 },
  rowTitle: { fontSize: 16, fontWeight: '600', color: colors.ink },
  rowValue: { fontSize: 22, fontWeight: '700', color: colors.ink, fontVariant: ['tabular-nums'] },
})
