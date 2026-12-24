const fs = require('node:fs')
const path = require('node:path')
const { withDangerousMod } = require('expo/config-plugins')

const MEDIAPIPE = 'node_modules/@mediapipe/tasks-vision'
const FILES = [
  `${MEDIAPIPE}/vision_bundle.mjs`,
  `${MEDIAPIPE}/wasm/vision_wasm_internal.js`,
  `${MEDIAPIPE}/wasm/vision_wasm_internal.wasm`,
  'models/pose_landmarker_full.task',
  'models/pose_landmarker_lite.task',
]

/** Copies MediaPipe and its models into the APK, so detection works without internet. */
module.exports = (config) =>
  withDangerousMod(config, [
    'android',
    ({ modRequest, ...rest }) => {
      const target = path.join(modRequest.platformProjectRoot, 'app/src/main/assets/pose')
      fs.mkdirSync(target, { recursive: true })
      for (const file of FILES) {
        const from = path.join(modRequest.projectRoot, file)
        if (!fs.existsSync(from)) throw new Error(`Missing ${file}. Run "npm install" and "npm run models" first.`)
        fs.copyFileSync(from, path.join(target, path.basename(file)))
      }
      return { modRequest, ...rest }
    },
  ])
