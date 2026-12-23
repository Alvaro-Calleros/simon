import Ionicons from '@expo/vector-icons/Ionicons'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useState } from 'react'
import { BackHandler, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context'
import type { IconName } from './src/components/ui.tsx'
import type { PoseSource } from './src/pose/protocol.ts'
import { ResultScreen } from './src/screens/ResultScreen.tsx'
import { HistoryScreen, HomeScreen, MoreScreen, TrainScreen } from './src/screens/tabs.tsx'
import { WorkoutScreen, type Selection } from './src/screens/WorkoutScreen.tsx'
import type { Session } from './src/sessions.ts'
import { colors, spacing } from './src/theme.ts'
import { useSessions } from './src/useSessions.ts'

type Tab = 'Home' | 'Train' | 'History' | 'More'
type Route =
  | { screen: 'tabs' }
  | { screen: 'workout'; selection: Selection; source: PoseSource }
  | { screen: 'result'; session: Session }

const tabIcons: Record<Tab, [active: IconName, inactive: IconName]> = {
  Home: ['home', 'home-outline'],
  Train: ['barbell', 'barbell-outline'],
  History: ['time', 'time-outline'],
  More: ['ellipsis-horizontal-circle', 'ellipsis-horizontal-circle-outline'],
}

export default function App() {
  return (
    <SafeAreaProvider>
      <Simon />
    </SafeAreaProvider>
  )
}

const Simon = () => {
  const insets = useSafeAreaInsets()
  const [tab, setTab] = useState<Tab>('Home')
  const [route, setRoute] = useState<Route>({ screen: 'tabs' })
  const { sessions, error, save, clear } = useSessions()

  const close = () => setRoute({ screen: 'tabs' })
  const openSession = (session: Session) => setRoute({ screen: 'result', session })
  const start = (selection: Selection, source: PoseSource) => setRoute({ screen: 'workout', selection, source })

  useEffect(() => {
    if (Platform.OS !== 'android' || route.screen !== 'result') return
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setRoute({ screen: 'tabs' })
      return true
    })
    return () => subscription.remove()
  }, [route.screen])

  if (route.screen === 'workout')
    return (
      <>
        <StatusBar style="light" />
        <WorkoutScreen
          selection={route.selection}
          source={route.source}
          onSave={save}
          onClose={(session) => (session ? openSession(session) : close())}
        />
      </>
    )

  const tabButton = (name: Tab) => {
    const active = tab === name
    const color = active ? colors.accent : colors.muted
    return (
      <Pressable key={name} accessibilityRole="tab" accessibilityState={{ selected: active }} onPress={() => setTab(name)} style={styles.tab}>
        <Ionicons name={tabIcons[name][active ? 0 : 1]} size={24} color={color} />
        <Text style={[styles.tabLabel, { color }]}>{name}</Text>
      </Pressable>
    )
  }

  return (
    <View style={styles.app}>
      <StatusBar style="dark" />
      <ScrollView
        key={route.screen === 'result' ? 'result' : tab}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.lg }]}
      >
        {error && <Text style={styles.error}>{error}</Text>}
        {route.screen === 'result' ? (
          <ResultScreen session={route.session} onClose={close} />
        ) : (
          <>
            {tab === 'Home' && <HomeScreen sessions={sessions} onOpen={openSession} onTrain={() => setTab('Train')} />}
            {tab === 'Train' && <TrainScreen onStart={start} />}
            {tab === 'History' && <HistoryScreen sessions={sessions} onOpen={openSession} />}
            {tab === 'More' && <MoreScreen sessions={sessions} onClear={clear} />}
          </>
        )}
      </ScrollView>
      {route.screen === 'tabs' && (
        <View style={[styles.tabBar, { paddingBottom: insets.bottom + spacing.xs }]}>
          {tabButton('Home')}
          {tabButton('Train')}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="New session"
            onPress={() => start('auto', 'camera')}
            style={({ pressed }) => [styles.startButton, pressed && styles.pressed]}
          >
            <Ionicons name="videocam" size={26} color="#fff" />
          </Pressable>
          {tabButton('History')}
          {tabButton('More')}
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  app: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: spacing.md, gap: spacing.md, width: '100%', maxWidth: 560, alignSelf: 'center' },
  error: { color: colors.warning, fontSize: 15, lineHeight: 21 },
  tabBar: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: spacing.sm },
  tab: { flex: 1, alignItems: 'center', gap: 2, minHeight: 44 },
  tabLabel: { fontSize: 12, fontWeight: '600' },
  startButton: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent, marginHorizontal: spacing.sm },
  pressed: { opacity: 0.7 },
})
