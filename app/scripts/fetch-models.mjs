import { mkdir, writeFile } from 'node:fs/promises'

const MODELS = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker'
const folder = new URL('../models/', import.meta.url)

await mkdir(folder, { recursive: true })
await Promise.all(
  ['full', 'lite'].map(async (variant) => {
    const name = `pose_landmarker_${variant}`
    const response = await fetch(`${MODELS}/${name}/float16/1/${name}.task`)
    if (!response.ok) throw new Error(`Could not download ${name}: HTTP ${response.status}`)
    await writeFile(new URL(`${name}.task`, folder), Buffer.from(await response.arrayBuffer()))
    console.log(`Saved models/${name}.task`)
  }),
)
