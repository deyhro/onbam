/**
 * [features/report/octoberReportExample.ts] 2026년 10월 리포트 예시 기록 (화면 확인 · 시연용)
 * - 서버 리포트가 아직 없어서 달력 · 일일 리포트를 미리 볼 수 있도록 10월에만 넣은 예시
 * - 하루에 대화 1~3번, 대화마다 시작 시각 · 밤토리 · 시작/끝 감정과 값 · 감정 6개 점수 · 요약
 * - 실천한 루틴: 취침 5개 · 기상 4개 (추천 루틴 + 직접 추가한 루틴 1개), 날마다 실천 여부가 다름
 *   → 달력 점(악화 · 유지 · 완화)과 감정 회복 차트가 이 값으로 계산됨 (features/report/emotionRecovery)
 * - 그날 실제 기록(서버 · 기기)이 있으면 실제 기록이 우선 (EmotionReportPage 에서 덮어씀)
 * - 출시 전에는 SHOW_OCTOBER_EXAMPLE 을 false 로 바꾸거나 이 파일을 지우면 됨
 */
import type { BamtoriId } from '../../constants/bamtori'
import { RECOMMENDED_ROUTINES, type RoutineKind } from '../../constants/routines'
import type { ConversationDetails, EmotionScores, ReportRecord } from './reportDay'
import type { ReportEmotionId } from './reportEmotions'
import type { ReportRoutineItem } from './reportRoutines'

/** 10월 예시를 보여줄지 (출시 전 false) */
export const SHOW_OCTOBER_EXAMPLE = true

/** 대화 한 번 예시: [시작 시각, 밤토리, 시작 감정, 시작 값, 끝 감정, 끝 값, 요약] */
type ExampleChat = readonly [string, BamtoriId, ReportEmotionId, number, ReportEmotionId, number, string]

/** 날짜(10월 n일) → [수면 만족도, 그날 대화들]. 없는 날은 기록 없음 */
const DAYS: Readonly<Record<number, readonly [number, readonly ExampleChat[]]>> = {
  1: [72, [
    ['21:10', 'TANBAM', 'fear', 86, 'fear', 78, '새 학기 발표 순서가 정해져서 걱정이 컸어요. 무엇부터 준비할지 함께 나눠 봤어요.'],
    ['22:40', 'DANBAM', 'fear', 78, 'sad', 55, '준비할 것을 하나씩 적어 보며 마음을 정리했어요. 걱정 아래 있던 서운함도 이야기했어요.'],
  ]],
  2: [65, [['21:30', 'TANBAM', 'anger', 82, 'anger', 79, '약속이 갑자기 바뀐 일로 화가 났어요. 다음에 어떻게 말할지 정리했지만 아직 마음이 풀리지 않았어요.']]],
  4: [80, [
    ['20:50', 'KKULBAM', 'sad', 70, 'sad', 62, '오랜만에 연락한 친구의 답이 늦어 서운했어요. 바쁜 사정이 있을 수 있다는 걸 떠올렸어요.'],
    ['23:10', 'BYEOLBAM', 'fear', 66, 'happy', 48, '내일 일정이 많지 않다는 걸 확인하고 편하게 쉬기로 했어요.'],
  ]],
  5: [58, [['23:20', 'DANBAM', 'disgust', 74, 'disgust', 86, '회의에서 의견이 무시당한 장면이 계속 떠올라 속상함이 더 커졌어요.']]],
  7: [84, [['22:05', 'BYEOLBAM', 'happy', 64, 'happy', 52, '산책하며 본 노을 이야기를 나누며 하루를 차분하게 마무리했어요.']]],
  8: [76, [
    ['21:15', 'TANBAM', 'fear', 85, 'fear', 70, '시험 범위가 넓어 막막했어요. 내일 할 분량을 정하고 나니 조금 가벼워졌어요.'],
    ['22:30', 'TANBAM', 'fear', 70, 'sad', 58, '공부 계획을 다시 보며 할 수 있는 만큼만 하기로 했어요.'],
    ['23:40', 'BYEOLBAM', 'sad', 58, 'happy', 46, '오늘 해낸 것을 세어 보며 잠자리에 들 준비를 했어요.'],
  ]],
  10: [62, [['22:50', 'DANBAM', 'sad', 68, 'sad', 66, '가족과 다툰 일이 마음에 남았어요. 내일 먼저 이야기해 보기로 했어요.']]],
  11: [88, [
    ['20:20', 'KKULBAM', 'happy', 80, 'happy', 72, '운동을 한 주 내내 꾸준히 해낸 것을 칭찬받았어요.'],
    ['21:40', 'KKULBAM', 'happy', 72, 'happy', 61, '다음 주 운동 계획을 같이 세우며 들뜬 마음을 조금 가라앉혔어요.'],
    ['23:05', 'BYEOLBAM', 'happy', 61, 'happy', 50, '뿌듯한 하루를 돌아보며 편안하게 잠들 준비를 했어요.'],
  ]],
  13: [55, [
    ['20:30', 'DANBAM', 'surprise', 80, 'fear', 84, '예상하지 못한 일정 변경 소식에 당황했고, 내일이 더 걱정됐어요.'],
    ['23:00', 'TANBAM', 'fear', 84, 'fear', 75, '바뀐 일정에 맞춰 할 일을 다시 나눠 보았어요.'],
  ]],
  14: [70, [
    ['20:45', 'DANBAM', 'sad', 72, 'sad', 63, '비 오는 날이라 기운이 없었어요. 오늘 힘들었던 순간을 천천히 이야기했어요.'],
    ['22:20', 'BYEOLBAM', 'sad', 63, 'sad', 57, '따뜻한 차를 마시며 쉬기로 했어요.'],
  ]],
  16: [79, [
    ['20:30', 'TANBAM', 'fear', 88, 'fear', 76, '면접 결과를 기다리며 불안했어요. 결과가 나오기 전까지 할 일을 정리했어요.'],
    ['21:55', 'KKULBAM', 'fear', 76, 'happy', 50, '준비한 만큼 했다는 걸 떠올리며 마음이 가벼워졌어요.'],
  ]],
  17: [68, [['23:15', 'DANBAM', 'anger', 72, 'anger', 70, '지하철에서 있었던 일로 기분이 상했어요. 이야기하며 조금 털어냈어요.']]],
  19: [83, [
    ['21:00', 'TANBAM', 'surprise', 74, 'happy', 61, '좋은 소식을 갑자기 들어 얼떨떨했어요. 앞으로의 계획을 같이 정리했어요.'],
    ['22:45', 'KKULBAM', 'happy', 61, 'happy', 50, '기쁜 마음을 차분히 가라앉히며 내일을 준비했어요.'],
  ]],
  21: [60, [['22:35', 'DANBAM', 'disgust', 66, 'sad', 79, '믿었던 사람에게 실망한 일을 이야기하다 서운함이 더 커졌어요.']]],
  22: [74, [
    ['20:15', 'DANBAM', 'fear', 79, 'fear', 72, '내일 병원 예약이 신경 쓰였어요. 걱정되는 점을 하나씩 말해 봤어요.'],
    ['21:25', 'TANBAM', 'fear', 72, 'fear', 64, '물어볼 것과 준비물을 정리해 두었어요.'],
    ['22:50', 'BYEOLBAM', 'fear', 64, 'sad', 56, '정리를 마치고 나니 조금 지쳤지만, 일찍 쉬기로 했어요.'],
  ]],
  24: [86, [['22:10', 'KKULBAM', 'happy', 66, 'happy', 49, '주말에 친구들과 보낸 시간을 떠올리며 즐겁게 대화를 마쳤어요.']]],
  25: [71, [
    ['20:40', 'TANBAM', 'anger', 80, 'disgust', 68, '부당하다고 느낀 일을 이야기하며 무엇이 가장 속상했는지 짚어 봤어요.'],
    ['22:20', 'DANBAM', 'disgust', 68, 'sad', 60, '속상한 마음을 그대로 인정하고 넘어가기로 했어요.'],
    ['23:50', 'BYEOLBAM', 'sad', 60, 'sad', 52, '조용히 숨을 고르며 잠들 준비를 했어요.'],
  ]],
  27: [66, [['23:05', 'DANBAM', 'sad', 71, 'sad', 69, '혼자 있는 시간이 길어 외로웠어요. 내일 친구에게 연락해 보기로 했어요.']]],
  28: [81, [
    ['20:40', 'TANBAM', 'fear', 81, 'fear', 73, '새로 맡은 일의 범위가 넓어 걱정됐어요. 먼저 할 일을 골라 봤어요.'],
    ['21:50', 'KKULBAM', 'fear', 73, 'happy', 54, '잘 해낸 경험을 떠올리며 자신감을 얻었어요.'],
  ]],
  30: [77, [['22:30', 'BYEOLBAM', 'surprise', 67, 'happy', 53, '오랜만에 받은 선물에 놀랐어요. 고마운 마음을 나누며 하루를 마무리했어요.']]],
  31: [69, [
    ['21:00', 'DANBAM', 'sad', 66, 'fear', 82, '한 달을 돌아보다 못 한 일이 떠올라 오히려 걱정이 커졌어요.'],
    ['22:15', 'TANBAM', 'fear', 82, 'fear', 66, '다음 달 계획을 세우며 걱정되는 일을 정리했어요. 할 수 있는 일부터 하기로 했어요.'],
  ]],
}

const EMOTION_ORDER: readonly ReportEmotionId[] = ['happy', 'anger', 'sad', 'disgust', 'fear', 'surprise']

/** 가장 큰 감정(main)이 level 점이 되도록 감정 6개 점수를 만듦 (나머지는 날짜로 정한 낮은 값) */
function scores(main: ReportEmotionId, level: number, seed: number): EmotionScores {
  return Object.fromEntries(EMOTION_ORDER.map((id, i) =>
    [id, id === main ? level : 6 + ((seed * 7 + i * 13) % Math.max(8, Math.round(level * 0.6)))])) as EmotionScores
}

// ===== 루틴 예시 (일일 리포트 '실천한 루틴' 접기 · 펼치기 확인용) =====
// 추천 루틴은 앱의 루틴 목록(constants/routines)에서 이름 · 이모지를 그대로 가져오고,
// 사용자가 직접 추가한 루틴 예시는 사용자가 고른 이모지로
const ROUTINE_IDS: Record<RoutineKind, readonly string[]> = {
  bed: ['bed-light', 'bed-bath', 'bed-relax', 'bed-thanks'],
  wake: ['wake-stretch', 'wake-sun', 'wake-water'],
}
const CUSTOM_ROUTINE: Record<RoutineKind, ReportRoutineItem> = {
  bed: { id: 'bed-custom-music', label: '잔잔한 음악 듣기', emoji: '🎧', done: false },
  wake: { id: 'wake-custom-diary', label: '아침 한 줄 일기', emoji: '📝', done: false },
}

/** 그날의 예시 루틴 (날짜로 실천 여부를 정해서 날마다 다름. 5의 배수 날은 전부 실천) */
function exampleRoutines(day: number): Record<RoutineKind, ReportRoutineItem[]> {
  const build = (kind: RoutineKind, salt: number) => {
    const recommended = ROUTINE_IDS[kind].flatMap((id) => RECOMMENDED_ROUTINES[kind].find((item) => item.id === id) ?? [])
      .map((item) => ({ id: item.id, label: item.label, emoji: item.emoji ?? '', done: false }))
    return [...recommended, CUSTOM_ROUTINE[kind]].map((item, i) => ({
      ...item,
      done: day % 5 === 0 || (day * 3 + i * 5 + salt) % 7 < 4,
    }))
  }
  return { bed: build('bed', 0), wake: build('wake', 2) }
}

/** 10월 예시 기록: 'YYYY-MM-DD' → 리포트 기록 */
export function octoberReportExamples(): Map<string, ReportRecord> {
  const records = new Map<string, ReportRecord>()
  if (!SHOW_OCTOBER_EXAMPLE) return records
  for (const [dayText, [score, chats]] of Object.entries(DAYS)) {
    const day = Number(dayText)
    const conversations: ConversationDetails[] = chats.map(([startedAt, bamtori, start, startLevel, end, endLevel, summary], i) => ({
      startedAt,
      bamtori,
      start,
      end,
      startLevel,
      endLevel,
      startRelief: 100 - startLevel, // 감정 완화 점수 예시: 감정이 셀수록 낮게
      endRelief: 100 - endLevel,
      startScores: scores(start, startLevel, day + i),
      endScores: scores(end, endLevel, day + i + 3),
      summary,
    }))
    const last = conversations[conversations.length - 1]
    records.set(`2026-10-${String(day).padStart(2, '0')}`, {
      score,
      emotion: last.end,
      conversation: last,
      conversations,
      routines: exampleRoutines(day),
    })
  }
  return records
}
