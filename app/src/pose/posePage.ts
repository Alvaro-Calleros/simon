import type { PoseSource } from './protocol.ts'

export type PoseAssets = { bundle: string; wasm: string; model: (variant: 'full' | 'lite') => string }

const TASKS_VISION = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0'
const MODELS = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker'

/** For Expo Go and the browser, which cannot read files from an APK. */
export const onlineAssets: PoseAssets = {
  bundle: `${TASKS_VISION}/vision_bundle.mjs`,
  wasm: `${TASKS_VISION}/wasm/vision_wasm_internal`,
  model: (variant) => `${MODELS}/pose_landmarker_${variant}/float16/1/pose_landmarker_${variant}.task`,
}

/** Copied into the APK by plugins/withPoseAssets.js. */
export const BUNDLED_ASSETS_URL = 'file:///android_asset/pose/'
export const bundledAssets: PoseAssets = {
  bundle: `${BUNDLED_ASSETS_URL}vision_bundle.mjs`,
  wasm: `${BUNDLED_ASSETS_URL}vision_wasm_internal`,
  model: (variant) => `${BUNDLED_ASSETS_URL}pose_landmarker_${variant}.task`,
}

// connect-src leaves out odml.pa.googleapis.com on purpose: MediaPipe posts usage metrics there
const CONTENT_SECURITY_POLICY = [
  "default-src 'none'",
  "script-src 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' blob:",
  'connect-src blob: data: file: https://cdn.jsdelivr.net https://storage.googleapis.com',
  "style-src 'unsafe-inline'",
  'media-src blob:',
  'img-src blob: data:',
  'worker-src blob:',
].join('; ')

/** Self-contained page that turns camera or video frames into landmarks. It does no counting and no rules. */
export const buildPosePage = (source: PoseSource, assets: PoseAssets) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${CONTENT_SECURITY_POLICY}">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover">
<style>
  html, body { margin: 0; height: 100%; background: #0B1220; overflow: hidden; }
  video, canvas { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; }
  .mirrored { transform: scaleX(-1); }
  label { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); padding: 16px 28px;
    border-radius: 999px; background: #2160E8; color: #fff; font: 600 17px system-ui, sans-serif; white-space: nowrap; }
  label[hidden] { display: none; }
  input { position: absolute; width: 1px; height: 1px; opacity: 0; }
</style>
</head>
<body>
<video id="video" playsinline muted></video>
<canvas id="canvas"></canvas>
<label id="picker" hidden>Choose a video<input id="file" type="file" accept="video/*"></label>
<script type="module">
const SOURCE = ${JSON.stringify(source)}
const BONES = [[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28],[27,29],[29,31],[28,30],[30,32]]
const JOINTS = [...new Set(BONES.flat())]
const MIN_DRAW_VISIBILITY = 0.3
const FRAME_INTERVAL_MS = 33
const VIDEO_STEP_SECONDS = 0.066
const SLOW_DETECTION_MS = 90
const SPEED_SAMPLES = 20

const video = document.getElementById('video')
const canvas = document.getElementById('canvas')
const picker = document.getElementById('picker')
const file = document.getElementById('file')
const ctx = canvas.getContext('2d')

let landmarker, stream, fileUrl
let delegate = 'GPU'
let variant = 'full'
let detectionTimes = []
let facing = 'user'
let highlighted = []
let looping = false
// The camera only previews until the app starts a set
let detecting = SOURCE === 'video'
let lastMediaTime = -1
let lastTimestamp = 0
let lastDetection = 0

const send = (message) => {
  const text = JSON.stringify(message)
  if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(text)
  else window.parent.postMessage(text, '*')
}
const setStatus = (status) => send({ type: 'status', status })
const fail = (message) => { looping = false; send({ type: 'error', message }) }

const MODEL_URLS = ${JSON.stringify({ full: assets.model('full'), lite: assets.model('lite') })}

// fetch() cannot read files packed in the app, XMLHttpRequest can
const download = (url) => new Promise((resolve, reject) => {
  const request = new XMLHttpRequest()
  request.open('GET', url)
  request.responseType = 'arraybuffer'
  request.onload = () => (request.response?.byteLength && request.status < 400 ? resolve(request.response) : reject(new Error('Could not load ' + url)))
  request.onerror = () => reject(new Error('Could not load ' + url))
  request.send()
})
const toBlobUrl = async (url, type) => URL.createObjectURL(new Blob([await download(url)], { type }))

let library
const loadLibrary = async () => {
  const [bundle, wasmLoaderPath, wasmBinaryPath] = await Promise.all([
    toBlobUrl('${assets.bundle}', 'text/javascript'),
    toBlobUrl('${assets.wasm}.js', 'text/javascript'),
    toBlobUrl('${assets.wasm}.wasm', 'application/wasm'),
  ])
  const { PoseLandmarker } = await import(bundle)
  return { PoseLandmarker, fileset: { wasmLoaderPath, wasmBinaryPath } }
}

const loadLandmarker = async (nextVariant, nextDelegate) => {
  library ??= await loadLibrary()
  const next = await library.PoseLandmarker.createFromOptions(library.fileset, {
    baseOptions: {
      modelAssetBuffer: new Uint8Array(await download(MODEL_URLS[nextVariant])),
      delegate: nextDelegate,
    },
    runningMode: 'VIDEO',
    numPoses: 1,
  })
  // The first inference compiles shaders and is slow, so it runs before any real frame
  const blank = document.createElement('canvas')
  blank.width = blank.height = 256
  blank.getContext('2d').fillRect(0, 0, 256, 256)
  next.detectForVideo(blank, nextTimestamp())
  landmarker?.close()
  landmarker = next
  variant = nextVariant
  delegate = nextDelegate
  detectionTimes = []
}

const nextTimestamp = () => (lastTimestamp = Math.max(lastTimestamp + 1, Math.round(performance.now())))

const draw = (points) => {
  if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
  }
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  if (!points) return
  const unit = Math.min(canvas.width, canvas.height) / 720
  const visible = (index) => points[index][2] >= MIN_DRAW_VISIBILITY
  const line = (a, b, color, width) => {
    if (!visible(a) || !visible(b)) return
    ctx.strokeStyle = color
    ctx.lineWidth = width * unit
    ctx.beginPath()
    ctx.moveTo(points[a][0], points[a][1])
    ctx.lineTo(points[b][0], points[b][1])
    ctx.stroke()
  }
  const dot = (index, color, size) => {
    if (!visible(index)) return
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(points[index][0], points[index][1], size * unit, 0, 2 * Math.PI)
    ctx.fill()
  }
  ctx.lineCap = 'round'
  for (const [a, b] of BONES) line(a, b, 'rgba(255,255,255,.75)', 4)
  for (const index of JOINTS) dot(index, '#fff', 6)
  if (highlighted.length !== 3) return
  const [first, vertex, last] = highlighted
  line(first, vertex, '#4D8BFF', 10)
  line(vertex, last, '#4D8BFF', 10)
  dot(vertex, '#4D8BFF', 14)
}

const detect = () => {
  const pose = landmarker.detectForVideo(video, nextTimestamp()).landmarks[0]
  return pose ? pose.map((p) => [p.x * video.videoWidth, p.y * video.videoHeight, p.visibility ?? 0]) : null
}

// Slows playback down to the speed of the phone, so no part of a rep is skipped
const matchPlaybackToDetection = (gap) => {
  if (gap > 0) video.playbackRate = Math.min(1, Math.max(0.1, (video.playbackRate * VIDEO_STEP_SECONDS) / gap))
}

const isTooSlow = (milliseconds) => {
  if (SOURCE !== 'camera' || variant !== 'full' || detectionTimes.length >= SPEED_SAMPLES) return false
  detectionTimes.push(milliseconds)
  return detectionTimes.length === SPEED_SAMPLES && detectionTimes.sort((a, b) => a - b)[SPEED_SAMPLES / 2] > SLOW_DETECTION_MS
}

const loop = async () => {
  if (!looping) return
  const now = performance.now()
  const hasNewFrame = video.readyState >= 2 && video.videoWidth && video.currentTime !== lastMediaTime
  if (detecting && hasNewFrame && now - lastDetection >= FRAME_INTERVAL_MS) {
    const mediaTime = video.currentTime
    if (SOURCE === 'video' && lastMediaTime >= 0) matchPlaybackToDetection(mediaTime - lastMediaTime)
    lastMediaTime = mediaTime
    lastDetection = now
    try {
      const landmarks = detect()
      draw(landmarks)
      send({ type: 'frame', t: SOURCE === 'video' ? mediaTime : now / 1000, landmarks })
      if (landmarks && isTooSlow(performance.now() - now)) await loadLandmarker('lite', delegate)
    } catch (error) {
      if (delegate === 'CPU') return fail('Pose detection stopped: ' + error.message)
      try { await loadLandmarker('lite', 'CPU') } catch { return fail('Pose detection is not supported on this phone.') }
    }
  }
  setTimeout(loop, 4)
}

const startLoop = () => {
  lastMediaTime = -1
  setStatus('running')
  if (looping) return
  looping = true
  loop()
}

const startCamera = async () => {
  if (!navigator.mediaDevices?.getUserMedia) return fail('This phone does not allow camera access here.')
  stream?.getTracks().forEach((track) => track.stop())
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 } },
    })
    for (const element of [video, canvas]) element.classList.toggle('mirrored', facing === 'user')
    video.srcObject = stream
    await video.play()
  } catch (error) {
    return fail(error.name === 'NotAllowedError' ? 'Camera access was denied.' : 'Could not open the camera: ' + error.message)
  }
  startLoop()
}

const playFile = async (blob) => {
  if (fileUrl) URL.revokeObjectURL(fileUrl)
  fileUrl = URL.createObjectURL(blob)
  video.src = fileUrl
  video.playbackRate = 1
  picker.hidden = true
  try {
    await video.play()
    startLoop()
  } catch {
    picker.hidden = false
    fail('This video format cannot be played.')
  }
}

let busy = Promise.resolve()
window.simon = (command) => {
  if (command.type === 'highlight') highlighted = command.joints
  if (command.type === 'detect') {
    detecting = command.on
    if (!detecting) draw(null)
  }
  if (command.type === 'flip') {
    facing = facing === 'user' ? 'environment' : 'user'
    busy = busy.then(startCamera)
  }
}

file.addEventListener('change', () => file.files[0] && playFile(file.files[0]))
video.addEventListener('ended', () => { looping = false; setStatus('ended') })
// Phones stop the camera while the app is in the background
document.addEventListener('visibilitychange', () => {
  if (SOURCE === 'camera' && !document.hidden && stream?.getTracks().some((track) => track.readyState === 'ended' || track.muted))
    busy = busy.then(startCamera)
})

setStatus('loading')
try {
  try { await loadLandmarker('full', 'GPU') } catch { await loadLandmarker('lite', 'CPU') }
  if (SOURCE === 'camera') await startCamera()
  else { picker.hidden = false; setStatus('ready') }
} catch (error) {
  fail('Could not load the pose model: ' + error.message)
}
</script>
</body>
</html>`
