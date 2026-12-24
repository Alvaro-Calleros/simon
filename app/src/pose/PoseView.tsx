import { isRunningInExpoGo } from 'expo'
import { useImperativeHandle, useMemo, useRef } from 'react'
import { Platform, StyleSheet } from 'react-native'
import { WebView } from 'react-native-webview'
import { colors } from '../theme.ts'
import { BUNDLED_ASSETS_URL, buildPosePage, bundledAssets, onlineAssets } from './posePage.ts'
import type { PoseViewProps } from './protocol.ts'

const isBundled = Platform.OS === 'android' && !isRunningInExpoGo()

const crashed = { type: 'error', message: 'The camera view stopped. Try again.' } as const

/** Detection runs in a WebView, the only option in Expo Go. The base URL must be one that Chromium trusts with the camera. */
export const PoseView = ({ source, onMessage, ref }: PoseViewProps) => {
  const webView = useRef<WebView<object>>(null)
  const page = useMemo(() => ({
    html: buildPosePage(source, isBundled ? bundledAssets : onlineAssets),
    baseUrl: isBundled ? BUNDLED_ASSETS_URL : 'https://localhost/',
  }), [source])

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
      allowFileAccess={isBundled}
      allowFileAccessFromFileURLs={isBundled}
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
