import AsyncStorage from '@react-native-async-storage/async-storage'
import * as Speech from 'expo-speech'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Platform } from 'react-native'

const STORAGE_KEY = 'simon.muted'
// Android only takes a bare language code: with a region it falls back to the phone's language
const language = Platform.OS === 'android' ? 'en' : 'en-US'

export const useVoice = (enabled: boolean) => {
  const silent = useRef(!enabled)
  const [muted, setMuted] = useState(false)

  const apply = useCallback((next: boolean) => {
    silent.current = next || !enabled
    setMuted(next)
    if (next) void Speech.stop()
  }, [enabled])

  useEffect(() => {
    // Without a stored choice the voice stays on, so a failed read needs no message
    AsyncStorage.getItem(STORAGE_KEY).then((stored) => stored === 'true' && apply(true)).catch(console.warn)
    return () => void Speech.stop()
  }, [apply])

  const toggleMuted = () => {
    apply(!muted)
    AsyncStorage.setItem(STORAGE_KEY, String(!muted)).catch(console.warn)
  }

  /** Cuts off whatever is being said, so the voice never lags behind the reps. */
  const speak = useCallback((text: string) => {
    if (silent.current) return
    void Speech.stop()
    Speech.speak(text, { language })
  }, [])

  return { muted, toggleMuted, speak }
}
