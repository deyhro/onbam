import { copyFileSync, mkdirSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const destination = join(root, 'public', 'vad')
const vadDist = join(root, 'node_modules', '@ricky0123', 'vad-web', 'dist')
const ortDist = join(root, 'node_modules', 'onnxruntime-web', 'dist')

mkdirSync(destination, { recursive: true })
for (const name of ['vad.worklet.bundle.min.js', 'silero_vad_v5.onnx']) {
  copyFileSync(join(vadDist, name), join(destination, name))
}
for (const name of readdirSync(ortDist).filter((file) => file.startsWith('ort-wasm-') && /\.(wasm|mjs)$/.test(file))) {
  copyFileSync(join(ortDist, name), join(destination, name))
}
