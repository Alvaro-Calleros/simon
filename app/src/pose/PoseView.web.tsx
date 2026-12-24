import { useEffect, useImperativeHandle, useMemo, useRef } from 'react'
import { buildPosePage, onlineAssets } from './posePage.ts'
import type { PoseCommand, PoseViewProps } from './protocol.ts'

type PoseWindow = Window & { simon?: (command: PoseCommand) => void }

/** Same page in an iframe, so the app can be tested on the desktop. */
export const PoseView = ({ source, onMessage, ref }: PoseViewProps) => {
  const frame = useRef<HTMLIFrameElement>(null)
  const page = useMemo(() => buildPosePage(source, onlineAssets), [source])

  useImperativeHandle(ref, () => ({
    send: (command) => (frame.current?.contentWindow as PoseWindow | null)?.simon?.(command),
  }))

  useEffect(() => {
    const listener = (event: MessageEvent) => {
      if (event.source === frame.current?.contentWindow) onMessage(JSON.parse(event.data))
    }
    window.addEventListener('message', listener)
    return () => window.removeEventListener('message', listener)
  }, [onMessage])

  return <iframe ref={frame} title="Pose" srcDoc={page} allow="camera; autoplay" style={{ flex: 1, border: 0 }} />
}
