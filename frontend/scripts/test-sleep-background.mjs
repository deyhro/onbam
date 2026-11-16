// node scripts/test-sleep-background.mjs (모의 오디오/네이티브 브리지, 실기기 테스트와 별개)
import fs from 'node:fs'
import ts from 'typescript'
import assert from 'node:assert/strict'

const dataUrl = (code) => `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`
const compile = (path) => ts.transpile(fs.readFileSync(path, 'utf8'), {
  module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022,
})
const storage = new Map()
const timers = new Map()
const events = new Map()
const nodes = []
const ramps = []
const calls = []
const platform = { android: true }
globalThis.__sleepSoundTest = { platform, calls }
let clock = 1_000
let serial = 0
Date.now = () => clock
globalThis.localStorage = { getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) }
globalThis.setTimeout = (fn, ms) => { timers.set(++serial, { fn, ms }); return serial }
globalThis.clearTimeout = (key) => timers.delete(key)
globalThis.document = globalThis.window = { addEventListener: (name, fn) => events.set(name, fn) }
const actions = new Map()
Object.defineProperty(globalThis, 'navigator', { value: {
  audioSession: { type: 'auto' }, mediaSession: { setActionHandler: (name, fn) => actions.set(name, fn) },
}, configurable: true })
globalThis.MediaMetadata = class { constructor(value) { Object.assign(this, value) } }
globalThis.AudioContext = class {
  currentTime = 10
  destination = {}
  resume() { return Promise.resolve() }
  createGain() { return { connect() {}, gain: {
    cancelScheduledValues() {}, setValueAtTime(v, t) { ramps.push([v, t]) },
    linearRampToValueAtTime(v, t) { ramps.push([v, t]) },
  } } }
  decodeAudioData() { return Promise.resolve({}) }
  createBufferSource() {
    const node = { connect() {}, disconnect() {}, start() {}, stops: [], stop(time) { this.stops.push(time) } }
    nodes.push(node)
    return node
  }
}
globalThis.fetch = async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) })
const configUrl = dataUrl(compile('src/features/settings/sleepSoundTimer.ts'))
const nativeUrl = dataUrl(`
  const { platform, calls } = globalThis.__sleepSoundTest;
  export const usesNativeSleepSound = () => platform.android;
  export const nativeSleepSound = Object.fromEntries(['play','stop','setVolume'].map(name =>
    [name, async options => { calls.push({name, options}); }]));
`)
const config = await import(configUrl)
const audio = await import(dataUrl(compile('src/features/settings/sleepSoundAudio.ts')
  .replace("'./sleepSoundTimer'", JSON.stringify(configUrl))
  .replace("'../../native/sleepSound'", JSON.stringify(nativeUrl))
  .replace('import.meta.env.BASE_URL', "'/'")))
const sounds = Object.keys(audio.SOUND_FILES)

assert.equal(config.getSoundTimer(), 30)
await audio.playSleepSound(sounds[0])
assert.equal(calls.at(-1).options.endsAt, 1_801_000)
assert.equal(calls.at(-1).options.file, audio.SOUND_FILES[sounds[0]])
assert.equal(timers.size, 0, 'Android에는 중복 JS 타이머 없음')
assert.equal(nodes.length, 0, 'Android에는 중복 Web Audio 재생 없음')
clock += 100
await audio.playSleepSound(sounds[1])
assert.deepEqual(calls.slice(-2).map((call) => call.name), ['stop', 'play'])
audio.setSoundVolume(73)
assert.equal(calls.at(-1).options.volume, 73)
await audio.playSleepSound('끄기')
assert.equal(calls.at(-1).name, 'stop')
assert.equal(audio.getSoundVolume(), 73)
config.saveSoundTimer(0)
await audio.playSleepSound(sounds[2])
assert.equal(calls.at(-1).options.endsAt, 0)
audio.stopSleepSound()

platform.android = false
config.saveSoundTimer(30)
await audio.playSleepSound(sounds[0])
assert.equal(timers.size, 1)
assert.equal(nodes.at(-1).loop, true)
assert.equal(nodes.at(-1).stops[0], 1810)
assert.deepEqual(ramps.at(-2), [0.73, 1805])
assert.deepEqual(ramps.at(-1), [0, 1810])
assert.equal(navigator.audioSession.type, 'playback')
events.get('visibilitychange')()
assert.equal(timers.size, 1, '이동 중 동일 세션 타이머 유지')
clock += 1_800_001
events.get('pageshow')()
assert.equal(timers.size, 0, '복귀 시 만료된 세션 정리')
assert.equal(navigator.mediaSession.playbackState, 'none')
await audio.playSleepSound(sounds[1])
actions.get('pause')()
assert.equal(timers.size, 0)
assert.equal(audio.getSoundVolume(), 73)
config.saveSoundTimer(0)
await audio.playSleepSound(sounds[2])
assert.equal(timers.size, 0)
assert.equal(nodes.at(-1).stops.length, 0)
audio.stopSleepSound()
// 실제 네이티브 래퍼의 명령 큐도 검증한다.
const ordered = []
globalThis.__nativeQueueTest = {
  plugin: Object.fromEntries(['play', 'stop', 'setVolume'].map((name) => [name, async () => {
    ordered.push(name)
    await Promise.resolve()
  }])),
}
const bridgeCode = compile('src/native/sleepSound.ts').replace(
  /import .* from '@capacitor\/core';/,
  'const Capacitor = { getPlatform: () => "android" }; const registerPlugin = () => globalThis.__nativeQueueTest.plugin;',
)
const bridge = await import(dataUrl(bridgeCode))
await Promise.all([
  bridge.nativeSleepSound.stop(),
  bridge.nativeSleepSound.play({ file: 'test.mp3', title: 'test', volume: 40, endsAt: 0 }),
  bridge.nativeSleepSound.stop(),
])
assert.deepEqual(ordered, ['stop', 'play', 'stop'])
console.log('PASS: native deadline handoff/no duplicate audio or timer, switch/off/volume, web fade/deadline/media session/unlimited playback')
