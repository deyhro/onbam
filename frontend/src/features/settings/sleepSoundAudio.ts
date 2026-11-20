import { useSyncExternalStore } from 'react'
import type { WhiteNoise } from './whiteNoise'
import { getSoundTimer } from './sleepSoundTimer'
import { nativeSleepSound, usesNativeSleepSound } from '../../native/sleepSound'

export const SOUND_FILES: Record<Exclude<WhiteNoise, '끄기'>, string> = {
  '강의실의 타이핑 소리': '강의실의 타이핑 소리.m4a',
  '바스락 낙엽 소리': '바스락 낙엽 소리.m4a',
  '싱잉볼 울림': '싱잉볼 울림.m4a',
  '차 안의 빗소리': '차 안의 빗소리.m4a',
  '처마 밑 빗소리': '처마 밑 빗소리.m4a',
  '잔잔한 파도 소리': '잔잔한 파도 소리.mp3',
}

type Sound = Exclude<WhiteNoise, '끄기'>
export type SleepSoundState = {
  sound: Sound | null
  status: 'stopped' | 'loading' | 'playing' | 'paused'
  remainingMs: number | null
  previewSound: Sound | null
  previewStatus: 'stopped' | 'loading' | 'playing' | 'paused'
  previewRemainingMs: number
}

type WebSession = {
  sound: Sound
  status: 'loading' | 'playing' | 'paused'
  remainingMs: number | null
  position: number
  startedAt: number
  endsAt: number
  preview: boolean
}

const VOLUME_KEY = 'onbam.sleepSoundVolume'
let volume = 40
let context: AudioContext | undefined
let gain: GainNode | undefined
let source: AudioBufferSourceNode | undefined
let session: WebSession | undefined
let savedSession: WebSession | undefined
let request = 0
let endTimer: ReturnType<typeof setTimeout> | undefined
let expectedNativeCommand: string | undefined
let nativeStopPending = false
const buffers = new Map<string, AudioBuffer>()
const listeners = new Set<() => void>()
const STOPPED: SleepSoundState = { sound: null, status: 'stopped', remainingMs: null, previewSound: null, previewStatus: 'stopped', previewRemainingMs: 0 }
let snapshot = STOPPED

function publish(next: SleepSoundState) {
  if (Object.keys(next).every(key => next[key as keyof SleepSoundState] === snapshot[key as keyof SleepSoundState])) return
  snapshot = next
  listeners.forEach(listener => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export const getSleepSoundState = () => snapshot
export const useSleepSoundState = () => useSyncExternalStore(subscribe, getSleepSoundState)

function remaining(current: WebSession) {
  if (current.preview && current.status === 'playing' && context) {
    return Math.max(0, (current.remainingMs ?? 10_000) - (context.currentTime - current.startedAt) * 1000)
  }
  return current.status === 'playing' && current.endsAt
    ? Math.max(0, current.endsAt - Date.now()) : current.remainingMs
}

function publishWeb() {
  const main = session?.preview ? savedSession : session
  publish({
    sound: main?.sound ?? null,
    status: main ? (session?.preview ? 'paused' : main.status) : 'stopped',
    remainingMs: main ? remaining(main) : null,
    previewSound: session?.preview ? session.sound : null,
    previewStatus: session?.preview ? session.status : 'stopped',
    previewRemainingMs: session?.preview ? remaining(session) ?? 0 : 0,
  })
}

function applyVolume() {
  if (!gain || !context) return
  const now = context.currentTime
  gain.gain.cancelScheduledValues(now)
  const left = session ? remaining(session) : null
  const fade = session && !session.preview && left !== null ? Math.min(1, left / 20_000) : 1
  gain.gain.setValueAtTime((volume || 40) / 100 * fade, now)
  if (session?.status === 'playing' && !session.preview && left !== null) {
    if (left > 20_000) gain.gain.setValueAtTime((volume || 40) / 100, now + (left - 20_000) / 1000)
    gain.gain.linearRampToValueAtTime(0, now + left / 1000)
  }
}

function mediaSession() {
  try {
    const nav = navigator as Navigator & { audioSession?: { type: string } }
    if (nav.audioSession) nav.audioSession.type = session ? 'playback' : 'auto'
    if (!('mediaSession' in nav)) return
    nav.mediaSession.metadata = session ? new MediaMetadata({ title: session.sound, artist: 'ONBAM' }) : null
    nav.mediaSession.playbackState = session ? (session.status === 'paused' ? 'paused' : 'playing') : 'none'
    nav.mediaSession.setActionHandler('pause', session ? () => { void (session?.preview ? pauseSleepSoundPreview() : pauseSleepSound()) } : null)
    nav.mediaSession.setActionHandler('play', session ? () => { void (session?.preview ? resumeSleepSoundPreview() : resumeSleepSound()) } : null)
    nav.mediaSession.setActionHandler('stop', session ? stopSleepSound : null)
  } catch {
    // Media Session is optional. The existing audio engine still handles playback.
  }
}

function releaseWebSource() {
  clearTimeout(endTimer)
  endTimer = undefined
  if (source) {
    source.onended = null
    source.stop()
    source.disconnect()
    source = undefined
  }
  if (gain && context) gain.gain.cancelScheduledValues(context.currentTime)
}

export function getSoundVolume() {
  try {
    const saved = localStorage.getItem(VOLUME_KEY)
    const parsed = saved === null ? volume : Number(saved)
    if (Number.isFinite(parsed)) volume = Math.max(0, Math.min(100, parsed))
  } catch { /* Keep the current value if storage is blocked. */ }
  return volume
}

export function setSoundVolume(next: number) {
  if (!Number.isFinite(next)) return
  volume = Math.max(0, Math.min(100, next))
  applyVolume()
  if (usesNativeSleepSound()) void nativeSleepSound.setVolume({ volume: volume || 40 }).catch(console.warn)
  try { localStorage.setItem(VOLUME_KEY, String(volume)) } catch { /* Playback remains available. */ }
}

export function stopSleepSound() {
  request += 1
  releaseWebSource()
  session = undefined
  savedSession = undefined
  publish(STOPPED)
  if (usesNativeSleepSound()) {
    expectedNativeCommand = undefined
    nativeStopPending = true
    void nativeSleepSound.stop().then(() => syncSleepSoundState()).catch(console.warn)
  } else mediaSession()
}

const getContextState = () => context?.state

async function startWeb(next: WebSession, autoplay = false) {
  const ticket = ++request
  releaseWebSource()
  session = { ...next, status: 'loading' }
  publishWeb()
  try {
    context ??= new AudioContext()
    if (!gain) {
      gain = context.createGain()
      gain.connect(context.destination)
    }
    getSoundVolume()
    // Resume before fetching to retain mobile user activation.
    const activation = context.resume()
    if (autoplay && getContextState() !== 'running') {
      // Browsers may leave resume() pending until the next user gesture.
      let deadline: ReturnType<typeof setTimeout> | undefined
      try {
        await Promise.race([activation, new Promise<void>(resolve => { deadline = setTimeout(resolve, 500) })])
      } finally {
        clearTimeout(deadline)
      }
      if (getContextState() !== 'running') {
        if (ticket === request) finishWeb()
        return
      }
    } else await activation
    if (ticket !== request) return
    const file = SOUND_FILES[next.sound]
    let buffer = buffers.get(file)
    if (!buffer) {
      const response = await fetch(`${import.meta.env.BASE_URL}sound/${encodeURIComponent(file)}`)
      if (!response.ok) throw new Error(`Sound request failed: ${response.status}`)
      buffer = await context.decodeAudioData(await response.arrayBuffer())
      buffers.set(file, buffer)
    }
    if (ticket !== request) return
    session = { ...next, position: next.position % buffer.duration, startedAt: context.currentTime, endsAt: 0 }
    if (next.status !== 'paused') {
      const node = context.createBufferSource()
      node.buffer = buffer
      node.loop = true
      node.connect(gain)
      source = node
      node.start(0, session.position)
      session.status = 'playing'
      session.endsAt = next.remainingMs === null ? 0 : Date.now() + next.remainingMs
      if (next.remainingMs !== null) {
        node.stop(context.currentTime + next.remainingMs / 1000)
        endTimer = setTimeout(() => expireWeb(ticket), next.remainingMs)
      }
      node.onended = () => { if (source === node && ticket === request) finishWeb() }
    }
    applyVolume()
    mediaSession()
    publishWeb()
  } catch (error) {
    if (ticket === request) finishWeb()
    console.warn('[sleepSound] Playback failed', error)
  }
}

function finishWeb() {
  if (session?.preview) stopSleepSoundPreview()
  else stopSleepSound()
}

function expireWeb(ticket: number) {
  if (ticket !== request || !session) return
  const left = remaining(session)
  if (session.preview && left !== null && left > 0) {
    endTimer = setTimeout(() => expireWeb(ticket), left)
  } else finishWeb()
}

function pauseWeb() {
  if (!session || session.status === 'paused') return
  const left = remaining(session)
  if (left === 0) { finishWeb(); return }
  const position = session.position + (source && context ? context.currentTime - session.startedAt : 0)
  request += 1
  releaseWebSource()
  session = { ...session, status: 'paused', remainingMs: left, position, endsAt: 0 }
  mediaSession()
  publishWeb()
}

function freshSession(sound: Sound, durationMs: number | null, preview = false): WebSession {
  return { sound, remainingMs: durationMs, status: 'playing', position: 0, startedAt: 0, endsAt: 0, preview }
}

async function startNative(sound: Sound, preview: boolean) {
  const ticket = ++request
  const commandId = crypto.randomUUID()
  expectedNativeCommand = commandId
  nativeStopPending = false
  const minutes = getSoundTimer()
  publish(preview ? { ...snapshot, status: snapshot.sound ? 'paused' : 'stopped', previewSound: sound, previewStatus: 'loading', previewRemainingMs: 10_000 }
    : { sound, status: 'loading', remainingMs: minutes ? minutes * 60_000 : null, previewSound: null, previewStatus: 'stopped', previewRemainingMs: 0 })
  try {
    const options = { file: SOUND_FILES[sound], title: sound, volume: getSoundVolume() || 40,
      durationMs: preview ? 10_000 : minutes ? minutes * 60_000 : null, commandId }
    if (preview) await nativeSleepSound.preview(options)
    else await nativeSleepSound.play(options)
    if (ticket === request) await syncSleepSoundState()
  } catch (error) {
    if (ticket === request) stopSleepSound()
    console.warn('[sleepSound] Native playback failed', error)
  }
}

export async function playSleepSound(sound: WhiteNoise, autoplay = false) {
  if (sound === '끄기') { stopSleepSound(); return }
  if (usesNativeSleepSound()) { await startNative(sound, false); return }
  savedSession = undefined
  const minutes = getSoundTimer()
  await startWeb(freshSession(sound, minutes ? minutes * 60_000 : null), autoplay)
}

export async function pauseSleepSound() {
  if (snapshot.previewSound) return
  if (usesNativeSleepSound()) {
    await nativeSleepSound.pause().catch(console.warn)
    await syncSleepSoundState()
  } else pauseWeb()
}

export async function resumeSleepSound() {
  if (snapshot.previewSound) return
  if (usesNativeSleepSound()) {
    await nativeSleepSound.resume().catch(console.warn)
    await syncSleepSoundState()
  } else if (session?.status === 'paused') await startWeb({ ...session, status: 'playing' })
}

export async function previewSleepSound(sound: Sound) {
  if (usesNativeSleepSound()) { await startNative(sound, true); return }
  if (!session?.preview) {
    pauseWeb()
    savedSession = session
  }
  await startWeb(freshSession(sound, 10_000, true))
}

export async function pauseSleepSoundPreview() {
  if (!snapshot.previewSound) return
  if (usesNativeSleepSound()) {
    await nativeSleepSound.pausePreview().catch(console.warn)
    await syncSleepSoundState()
  } else pauseWeb()
}

export async function resumeSleepSoundPreview() {
  if (!snapshot.previewSound) return
  if (usesNativeSleepSound()) {
    await nativeSleepSound.resumePreview().catch(console.warn)
    await syncSleepSoundState()
  } else if (session?.preview && session.status === 'paused') {
    await startWeb({ ...session, status: 'playing' })
  }
}

export function stopSleepSoundPreview() {
  if (usesNativeSleepSound()) {
    if (!snapshot.previewSound) return
    request += 1
    expectedNativeCommand = undefined
    publish({ ...snapshot, previewSound: null, previewStatus: 'stopped', previewRemainingMs: 0 })
    void nativeSleepSound.stopPreview().then(() => syncSleepSoundState()).catch(console.warn)
    return
  }
  if (!session?.preview) return
  request += 1
  releaseWebSource()
  const restore = savedSession
  savedSession = undefined
  session = restore
  mediaSession()
  publishWeb()
}

export async function syncSleepSoundState() {
  if (!usesNativeSleepSound()) {
    if (session?.status === 'playing' && remaining(session) === 0) finishWeb()
    else publishWeb()
    return
  }
  const ticket = request
  try {
    const state = await nativeSleepSound.getState()
    if (ticket !== request || (expectedNativeCommand && state.commandId !== expectedNativeCommand)) return
    if (nativeStopPending && (state.status !== 'stopped' || state.previewSound)) return
    expectedNativeCommand = undefined
    nativeStopPending = false
    const sound = state.sound && state.sound in SOUND_FILES ? state.sound as Sound : null
    const previewSound = state.previewSound && state.previewSound in SOUND_FILES ? state.previewSound as Sound : null
    publish({ sound, status: sound ? state.status : 'stopped', remainingMs: state.remainingMs, previewSound,
      previewStatus: previewSound ? state.previewStatus : 'stopped',
      previewRemainingMs: previewSound ? state.previewRemainingMs : 0 })
  } catch (error) {
    console.warn('[sleepSound] State sync failed', error)
  }
}

if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { void syncSleepSoundState() })
if (typeof window !== 'undefined') window.addEventListener('pageshow', () => { void syncSleepSoundState() })
