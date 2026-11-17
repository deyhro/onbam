// Mocked engine regression checks. Real-device playback requires separate verification.
import fs from 'node:fs'
import vm from 'node:vm'
import crypto from 'node:crypto'
import ts from 'typescript'
import assert from 'node:assert/strict'

let clock = 1000
let audioClock = 0
let isNative = false
let serial = 0
let contextCount = 0
const timers = new Map()
const storage = new Map()
const nodes = []
const ramps = []
const calls = []
const events = new Map()
const actions = new Map()
const stopped = { sound: null, status: 'stopped', remainingMs: null, previewSound: null, previewStatus: 'stopped', previewRemainingMs: 0, commandId: '' }
let nativeState = { ...stopped }
const plugin = {
  async play(options) { calls.push(['play', options]); nativeState = { ...stopped, sound: options.title, status: 'playing', remainingMs: options.durationMs, commandId: options.commandId } },
  async pause() { calls.push(['pause']); nativeState.status = 'paused' },
  async resume() { calls.push(['resume']); nativeState.status = 'playing' },
  async preview(options) { calls.push(['preview', options]); nativeState = { ...nativeState, status: 'paused', previewSound: options.title, previewStatus: 'playing', previewRemainingMs: 10000, commandId: options.commandId } },
  async pausePreview() { calls.push(['pausePreview']); nativeState.previewStatus = 'paused' },
  async resumePreview() { calls.push(['resumePreview']); nativeState.previewStatus = 'playing' },
  async stopPreview() { calls.push(['stopPreview']); nativeState.previewSound = null; nativeState.previewStatus = 'stopped'; nativeState.previewRemainingMs = 0; nativeState.status = 'playing' },
  async stop() { calls.push(['stop']); nativeState = { ...stopped } },
  async setVolume(options) { calls.push(['setVolume', options]) },
  async getState() { return { ...nativeState } },
}
class AudioContext {
  constructor() { contextCount++ }
  get currentTime() { return audioClock }
  destination = {}
  resume() { return Promise.resolve() }
  decodeAudioData() { return Promise.resolve({ duration: 120 }) }
  createGain() { return { connect() {}, gain: {
    cancelScheduledValues() {}, setValueAtTime(v, t) { ramps.push(['set', v, t]) },
    linearRampToValueAtTime(v, t) { ramps.push(['ramp', v, t]) },
  } } }
  createBufferSource() {
    const node = { running: false, stops: [], connect() {}, disconnect() {},
      start(when, offset) { this.running = true; this.offset = offset },
      stop(at) { this.stops.push(at); if (at === undefined) this.running = false },
    }
    nodes.push(node)
    return node
  }
}
function load(path, mocks = {}) {
  const exports = {}
  const code = ts.transpileModule(fs.readFileSync(path, 'utf8').replaceAll('import.meta.env.BASE_URL', "'/'"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
  vm.runInNewContext(code, {
    exports, require: name => mocks[name], console, crypto, AudioContext,
    localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
    Date: class extends Date { static now() { return clock } },
    setTimeout: (fn, ms) => { const id = ++serial; timers.set(id, { fn, at: clock + ms }); return id },
    clearTimeout: id => timers.delete(id),
    document: { addEventListener: (name, fn) => events.set(name, fn) },
    window: { addEventListener: (name, fn) => events.set(name, fn) },
    navigator: { audioSession: {}, mediaSession: { setActionHandler: (name, fn) => actions.set(name, fn) } },
    MediaMetadata: class { constructor(data) { Object.assign(this, data) } },
    fetch: async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) }),
  })
  return exports
}
const config = load('src/features/settings/sleepSoundTimer.ts')
const bridge = load('src/native/sleepSound.ts', {
  '@capacitor/core': { Capacitor: { getPlatform: () => isNative ? 'android' : 'web' }, registerPlugin: () => plugin },
})
const audio = load('src/features/settings/sleepSoundAudio.ts', {
  react: {}, './sleepSoundTimer': config, '../../native/sleepSound': bridge,
})
const sounds = Object.keys(audio.SOUND_FILES)
for (const file of Object.values(audio.SOUND_FILES)) assert(fs.statSync(`public/sound/${file}`).size > 0)
const flush = async () => { for (let i = 0; i < 12; i++) await Promise.resolve() }
async function advance(ms) {
  clock += ms
  audioClock += ms / 1000
  for (const [id, timer] of [...timers]) {
    if (timer.at <= clock) { timers.delete(id); timer.fn() }
  }
  await flush()
  await audio.syncSleepSoundState()
}
const state = audio.getSleepSoundState
const activeNodes = () => nodes.filter(n => n.running && !n.stops.some(at => at !== undefined && at <= audioClock)).length

config.saveSoundTimer(30)
await audio.playSleepSound(sounds[0])
assert.equal(state().remainingMs, 1800000)
assert.equal(nodes.at(-1).loop, true)
assert.equal(timers.size, 1)
assert.equal(ramps.at(-2)[2], audioClock + 1780)
await advance(10000)
await audio.pauseSleepSound()
const frozen = state().remainingMs
assert.equal(frozen, 1790000)
assert.equal(activeNodes(), 0)
await advance(20000)
assert.equal(state().remainingMs, frozen)
await audio.resumeSleepSound()
assert.equal(nodes.at(-1).offset, 10)
await advance(5000)
const beforePreview = state().remainingMs
await audio.previewSleepSound(sounds[1])
assert.equal(state().previewSound, sounds[1])
assert.equal(state().status, 'paused')
assert.equal(activeNodes(), 1)
await advance(4000)
assert.equal(state().previewRemainingMs, 6000)
await audio.pauseSleepSoundPreview()
assert.equal(state().previewStatus, 'paused')
assert.equal(activeNodes(), 0)
await advance(3000)
assert.equal(state().previewRemainingMs, 6000)
assert.equal(state().remainingMs, beforePreview)
await audio.resumeSleepSoundPreview()
assert.equal(nodes.at(-1).offset, 4)
await advance(6000)
assert.equal(state().previewSound, null)
assert.equal(state().status, 'playing')
assert.equal(nodes.at(-1).offset, 15)
assert.equal(state().remainingMs, beforePreview)
assert.equal(state().previewRemainingMs, 0)
await audio.previewSleepSound(sounds[1])
assert.equal(nodes.at(-1).offset, 0)
// A suspended Web Audio clock must not advance the preview progress from wall time alone.
clock += 10000
for (const [id, timer] of [...timers]) {
  if (timer.at <= clock) { timers.delete(id); timer.fn() }
}
await flush()
await audio.syncSleepSoundState()
assert.equal(state().previewRemainingMs, 10000)
assert.equal(state().previewStatus, 'playing')
await advance(10000)
assert.equal(state().previewSound, null)
assert.equal(state().remainingMs, beforePreview)
await audio.pauseSleepSound()
await audio.previewSleepSound(sounds[2])
audio.stopSleepSoundPreview()
await flush()
assert.equal(state().status, 'paused')
assert.equal(activeNodes(), 0)
await Promise.all([audio.previewSleepSound(sounds[3]), audio.previewSleepSound(sounds[4])])
assert.equal(state().previewSound, sounds[4])
assert.equal(activeNodes(), 1)
audio.stopSleepSound()
await advance(20000)
assert.equal(state().sound, null)
assert.equal(activeNodes(), 0)
const loading = audio.playSleepSound(sounds[3])
audio.stopSleepSound()
await loading
assert.equal(state().status, 'stopped')
assert.equal(activeNodes(), 0)
config.saveSoundTimer(0)
await audio.playSleepSound(sounds[5])
assert.equal(state().remainingMs, null)
assert.equal(timers.size, 0)
await advance(900000)
assert.equal(state().status, 'playing')
audio.stopSleepSound()
config.saveSoundTimer(15)
await audio.playSleepSound(sounds[0])
await advance(885000)
audio.setSoundVolume(73)
assert.equal(ramps.at(-2)[1], 0.73 * 0.75)
await advance(15000)
assert.equal(state().status, 'stopped')
assert.equal(audio.getSoundVolume(), 73)
assert.equal(contextCount, 1)

isNative = true
config.saveSoundTimer(30)
await audio.playSleepSound(sounds[0])
assert.equal(state().status, 'playing')
assert.equal(calls.at(-1)[1].durationMs, 1800000)
assert.equal(timers.size, 0)
await audio.pauseSleepSound()
assert.equal(state().status, 'paused')
await audio.resumeSleepSound()
assert.equal(state().status, 'playing')
await audio.previewSleepSound(sounds[1])
assert.equal(calls.at(-1)[0], 'preview')
assert.equal(calls.at(-1)[1].durationMs, 10000)
await audio.pauseSleepSoundPreview()
assert.equal(state().previewStatus, 'paused')
assert.equal(calls.at(-1)[0], 'pausePreview')
await audio.resumeSleepSoundPreview()
assert.equal(state().previewStatus, 'playing')
assert.equal(calls.at(-1)[0], 'resumePreview')
audio.stopSleepSoundPreview()
await flush()
assert.equal(state().previewSound, null)
audio.setSoundVolume(64)
await flush()
assert.equal(calls.at(-1)[1].volume, 64)
audio.stopSleepSound()
await flush()
assert.equal(state().status, 'stopped')
config.saveSoundTimer(0)
await audio.playSleepSound(sounds[2])
assert.equal(calls.at(-1)[1].durationMs, null)
audio.stopSleepSound()
await flush()
assert.equal(contextCount, 1)
console.log('PASS six asset paths, singleton Web Audio, actual-clock preview progress, preview pause/resume/restart, main timer restoration, rapid switching/stop, unlimited playback, fade/volume, native commands and state')
