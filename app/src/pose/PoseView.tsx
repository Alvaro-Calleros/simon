import { useImperativeHandle, useMemo, useRef } from 'react'
import { StyleSheet } from 'react-native'
import { WebView } from 'react-native-webview'
import { colors } from '../theme.ts'
import { buildPosePage } from './posePage.ts'
import type { PoseViewProps } from './protocol.ts'

const crashed = { type: 'error', message: 'The camera view stopped. Try again.' } as const

/** Expo Go has no native MediaPipe, so detection runs in a WebView. The https baseUrl is what enables the camera. */
export const PoseView = ({ source, onMessage, ref }: PoseViewProps) => {
  const webView = useRef<WebView<object>>(null)
  const page = useMemo(() => ({ html: buildPosePage(source), baseUrl: 'https://localhost/' }), [source])

  useImperativeHandle(ref, () => ({
    send: (command) => webView.current?.injectJavaScript(`window.simon?.(${JSON.stringify(command)}); true`),
  }))

  return (
    <WebView<object>
      ref={webView}
      source={page}
      originWhitelist={['*']}
      onMessage={(event) => onMessage(JSON.parse(event.nativeEvent.data))}
      onRenderProcessGone={() => onMessage(crashed)}
      onContentProcessDidTerminate={() => onMessage(crashed)}
      allowsInlineMediaPlayback
      mediaPlaybackRequiresUserAction={false}
      mediaCapturePermissionGrantType="grant"
      scrollEnabled={false}
      bounces={false}
      overScrollMode="never"
      style={styles.view}
    />
  )
}

const styles = StyleSheet.create({ view: { flex: 1, backgroundColor: colors.camera } })
