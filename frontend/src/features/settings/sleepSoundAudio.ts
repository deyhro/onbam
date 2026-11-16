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

const VOLUME_KEY = 'onbam.sleepSoundVolume'
let volume = 40
let context: AudioContext | undefined
let gain: GainNode | undefined
let source: AudioBufferSourceNode | undefined
let request = 0
let endTimer: ReturnType<typeof setTimeout> | undefined
let endsAt = 0
let audioEndsAt = 0
const buffers = new Map<string, AudioBuffer>()

function applyVolume() {
  if (!gain || !context) return
  const now = context.currentTime
  gain.gain.cancelScheduledValues(now)
  if (audioEndsAt && source) {
    const remaining = Math.max(0, audioEndsAt - now)
    gain.gain.setValueAtTime((volume / 100) * Math.min(1, remaining / 5), now)
    // 페이드 중 음량을 바꿔도 종료 시각과 남은 페이드를 유지한다.
    if (remaining > 5) gain.gain.setValueAtTime(volume / 100, audioEndsAt - 5)
    gain.gain.linearRampToValueAtTime(0, audioEndsAt)
  } else {
    gain.gain.setValueAtTime(volume / 100, now)
  }
}

function checkDeadline() {
  // Android 서비스가 동일한 종료 시각을 담당한다. WebView 복귀로 재시작하지 않는다.
  if (usesNativeSleepSound()) return
  if (endsAt && Date.now() >= endsAt) stopSleepSound()
}

function webPlaybackSession(title?: string) {
  try {
    const nav = navigator as Navigator & { audioSession?: { type: string } }
    if (nav.audioSession) nav.audioSession.type = title ? 'playback' : 'auto'
    if ('mediaSession' in nav) {
      nav.mediaSession.metadata = title ? new MediaMetadata({ title, artist: 'ONBAM' }) : null
      nav.mediaSession.playbackState = title ? 'playing' : 'none'
      nav.mediaSession.setActionHandler('pause', title ? stopSleepSound : null)
      nav.mediaSession.setActionHandler('stop', title ? stopSleepSound : null)
    }
  } catch {
    // 미지원 브라우저에서도 기존 재생과 타이머를 유지한다.
  }
}

// 백그라운드에서 JS 타이머가 지연되면 복귀 시 실제 경과 시간을 확인한다.
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', checkDeadline)
if (typeof window !== 'undefined') window.addEventListener('pageshow', checkDeadline)

export function getSoundVolume() {
  try {
    const saved = localStorage.getItem(VOLUME_KEY)
    const parsed = saved === null ? volume : Number(saved)
    if (Number.isFinite(parsed)) volume = Math.max(0, Math.min(100, parsed))
  } catch {
    // 저장소가 차단되어도 이번 실행의 값을 유지한다.
  }
  return volume
}

export function setSoundVolume(next: number) {
  if (!Number.isFinite(next)) return
  volume = Math.max(0, Math.min(100, next))
  applyVolume()
  if (usesNativeSleepSound()) {
    void nativeSleepSound.setVolume({ volume }).catch((error) => console.warn('[sleepSound] 음량 변경 실패', error))
  }
  try {
    localStorage.setItem(VOLUME_KEY, String(volume))
  } catch {
    // 저장소 오류는 재생과 슬라이더 조작을 막지 않는다.
  }
}

export function stopSleepSound() {
  request += 1
  clearTimeout(endTimer)
  endTimer = undefined
  endsAt = 0
  audioEndsAt = 0
  if (source) {
    source.stop()
    source.disconnect()
    source = undefined
  }
  if (gain && context) gain.gain.cancelScheduledValues(context.currentTime)
  if (usesNativeSleepSound()) {
    void nativeSleepSound.stop().catch((error) => console.warn('[sleepSound] 재생 중지 실패', error))
  } else {
    webPlaybackSession()
  }
}

// 반드시 저장 버튼 등 사용자 조작에서 호출한다. 화면 이동 시에도 재생은 유지한다.
export async function playSleepSound(sound: WhiteNoise) {
  stopSleepSound()
  if (sound === '끄기') return
  const ticket = request
  try {
    if (usesNativeSleepSound()) {
      // 기존 설정과 종료 시각을 서비스에 전달한다. JS 타이머는 중복 실행하지 않는다.
      const minutes = getSoundTimer()
      endsAt = minutes > 0 ? Date.now() + minutes * 60_000 : 0
      await nativeSleepSound.play({ file: SOUND_FILES[sound], title: sound, volume: getSoundVolume(), endsAt })
      return
    }
    webPlaybackSession(sound)
    context ??= new AudioContext()
    if (!gain) {
      gain = context.createGain()
      gain.connect(context.destination)
    }
    gain.gain.value = getSoundVolume() / 100
    // fetch/decode 전에 resume을 호출해 모바일의 사용자 활성화를 사용한다.
    await context.resume()
    if (ticket !== request) return
    const file = SOUND_FILES[sound]
    let buffer = buffers.get(file)
    if (!buffer) {
      const response = await fetch(`${import.meta.env.BASE_URL}sound/${encodeURIComponent(file)}`)
      if (!response.ok) throw new Error(`음원 요청 실패: ${response.status}`)
      buffer = await context.decodeAudioData(await response.arrayBuffer())
      buffers.set(file, buffer)
    }
    if (ticket !== request) return
    const next = context.createBufferSource()
    next.buffer = buffer
    next.loop = true
    next.connect(gain)
    source = next
    next.start()
    const minutes = getSoundTimer()
    if (minutes > 0) {
      const seconds = minutes * 60
      endsAt = Date.now() + seconds * 1000
      audioEndsAt = context.currentTime + seconds
      applyVolume()
      // 오디오 시계에도 종료를 예약해 JS 타이머 지연에 대비한다.
      next.stop(audioEndsAt)
      endTimer = setTimeout(() => {
        if (ticket === request) stopSleepSound()
      }, seconds * 1000)
    }
    next.onended = () => {
      if (source === next) stopSleepSound()
    }
  } catch (error) {
    if (ticket === request) stopSleepSound()
    console.warn('[sleepSound] 수면 사운드를 재생하지 못했습니다.', error)
  }
}
