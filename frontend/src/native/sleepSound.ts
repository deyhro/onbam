import { Capacitor, registerPlugin } from '@capacitor/core'

interface SleepSoundPlugin {
  play(options: { file: string; title: string; volume: number; endsAt: number }): Promise<void>
  stop(): Promise<void>
  setVolume(options: { volume: number }): Promise<void>
}

const plugin = registerPlugin<SleepSoundPlugin>('SleepSound')
let commands = Promise.resolve()

// 빠른 저장/끄기/음원 전환도 서비스에 동일한 순서로 전달한다.
function enqueue(command: () => Promise<void>) {
  const result = commands.then(command)
  commands = result.catch(() => {})
  return result
}

export const nativeSleepSound: SleepSoundPlugin = {
  play: (options) => enqueue(() => plugin.play(options)),
  stop: () => enqueue(() => plugin.stop()),
  setVolume: (options) => enqueue(() => plugin.setVolume(options)),
}
export const usesNativeSleepSound = () => Capacitor.getPlatform() === 'android'
