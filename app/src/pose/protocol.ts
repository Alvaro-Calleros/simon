import type { Landmark } from '../engine/session.ts'

export type PoseSource = 'camera' | 'video'
export type PoseStatus = 'loading' | 'ready' | 'running' | 'ended'

export type PoseMessage =
  | { type: 'status'; status: PoseStatus }
  | { type: 'frame'; t: number; landmarks: Landmark[] | null }
  | { type: 'error'; message: string }

export type PoseCommand = { type: 'flip' } | { type: 'detect'; on: boolean } | { type: 'highlight'; joints: number[] }

export type PoseHandle = { send: (command: PoseCommand) => void }

export type PoseViewProps = {
  source: PoseSource
  onMessage: (message: PoseMessage) => void
  ref?: React.Ref<PoseHandle>
}
