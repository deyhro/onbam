import { Capacitor, registerPlugin } from '@capacitor/core'

export type NativeSoundState = {
  sound: string | null
  status: 'stopped' | 'loading' | 'playing' | 'paused'
  remainingMs: number | null
  previewSound: string | null
  previewStatus: 'stopped' | 'loading' | 'playing' | 'paused'
  previewRemainingMs: number
  commandId: string
}

type PlayOptions = { file: string; title: string; volume: number; durationMs: number | null; commandId: string }

interface SleepSoundPlugin {
  play(options: PlayOptions): Promise<void>
  preview(options: PlayOptions): Promise<void>
  stopPreview(): Promise<void>
  pausePreview(): Promise<void>
  resumePreview(): Promise<void>
  pause(): Promise<void>
  resume(): Promise<void>
  getState(): Promise<NativeSoundState>
  stop(): Promise<void>
  setVolume(options: { volume: number }): Promise<void>
}

const plugin = registerPlugin<SleepSoundPlugin>('SleepSound')
let commands = Promise.resolve()

// 빠른 저장/끄기/음원 전환도 서비스에 동일한 순서로 전달한다.
function enqueue<T>(command: () => Promise<T>) {
  const result = commands.then(command)
  commands = result.then(() => {}, () => {})
  return result
}

export const nativeSleepSound: SleepSoundPlugin = {
  play: (options) => enqueue(() => plugin.play(options)),
  preview: (options) => enqueue(() => plugin.preview(options)),
  stopPreview: () => enqueue(() => plugin.stopPreview()),
  pausePreview: () => enqueue(() => plugin.pausePreview()),
  resumePreview: () => enqueue(() => plugin.resumePreview()),
  pause: () => enqueue(() => plugin.pause()),
  resume: () => enqueue(() => plugin.resume()),
  getState: () => enqueue(() => plugin.getState()),
  stop: () => enqueue(() => plugin.stop()),
  setVolume: (options) => enqueue(() => plugin.setVolume(options)),
}
export const usesNativeSleepSound = () => Capacitor.getPlatform() === 'android'
