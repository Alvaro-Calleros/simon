import AsyncStorage from '@react-native-async-storage/async-storage'
import { useCallback, useEffect, useRef, useState } from 'react'
import { upgradeSession, upsertSession, type Session } from './sessions.ts'

const STORAGE_KEY = 'simon.sessions'

export const useSessions = () => {
  const latest = useRef<Session[]>([])
  const [sessions, setSessions] = useState<Session[]>([])
  const [error, setError] = useState<string>()

  const show = useCallback((next: Session[]) => {
    latest.current = next
    setSessions(next)
  }, [])

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((stored) => stored && show(JSON.parse(stored).map(upgradeSession)))
      .catch(() => setError('Could not load your history.'))
  }, [show])

  const store = useCallback(async (next: Session[]) => {
    show(next)
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      setError(undefined)
    } catch {
      setError('Could not save to this phone. Your last change will be lost when you close Simon.')
    }
  }, [show])

  const save = useCallback((session: Session) => store(upsertSession(latest.current, session)), [store])
  const clear = useCallback(() => store([]), [store])

  return { sessions, error, save, clear }
}
