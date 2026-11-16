export const SOUND_TIMERS = [
  { minutes: 15, label: '15분 후 종료', summary: '15분 후' },
  { minutes: 30, label: '30분 후 종료', summary: '30분 후' },
  { minutes: 60, label: '1시간 후 종료', summary: '1시간 후' },
  { minutes: 120, label: '2시간 후 종료', summary: '2시간 후' },
  { minutes: 0, label: '자동 종료 안 함', summary: '자동 종료 안 함' },
] as const

export type SoundTimer = (typeof SOUND_TIMERS)[number]['minutes']
const STORAGE_KEY = 'onbam.sleepSoundTimer'
let current: SoundTimer = 30

export function getSoundTimer(): SoundTimer {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    const option = SOUND_TIMERS.find((item) => saved !== null && item.minutes === Number(saved))
    if (option) return option.minutes
  } catch {
    // 저장소가 차단되어도 이번 실행의 값을 유지한다.
  }
  return current
}

export function saveSoundTimer(minutes: SoundTimer) {
  current = minutes
  try {
    localStorage.setItem(STORAGE_KEY, String(minutes))
  } catch {
    // 저장소가 차단되어도 이번 실행의 값을 유지한다.
  }
}
