import type { EmotionId } from '../../constants/emotions'
import type { ConversationDetails, ReportRecord } from './reportDay'
import type { ReportEmotionId } from './reportEmotions'

const originalEmotions: (EmotionId | null)[] = [
  'neutral', 'happy', 'sad', 'neutral', 'happy', 'surprise', 'happy', null, 'sad', 'anger',
  'neutral', 'happy', 'fear', 'sad', 'neutral', null, 'happy', 'neutral', 'disgust', 'sad',
  'happy', 'surprise', 'happy', 'neutral', null, 'anger', 'neutral', 'sad', 'happy', 'happy', 'neutral',
]

const sleepScores: (number | null)[] = [
  72, 84, 55, 68, 80, 76, 88, null, 50, 42,
  66, 82, 38, 58, 70, null, 86, 74, 46, 60,
  90, 78, 84, 70, null, 44, 68, 56, 82, 92, 75,
]

const neutralExamples: Readonly<Partial<Record<number, ReportEmotionId>>> = {
  1: 'fear',
  4: 'disgust',
  11: 'surprise',
  15: 'happy',
  18: 'sad',
  24: 'anger',
  27: 'disgust',
  31: 'fear',
}

const conversations: Readonly<Partial<Record<number, ConversationDetails>>> = {
  1: { start: 'surprise', keywords: ['새업무', '첫출근', '적응'], summary: '첫 출근에 예상보다 많은 일을 안내받아 잠시 당황했어요. 다음 날 혼자 처리해야 할 일이 걱정되어 미리 확인할 질문을 적었어요.' },
  2: { start: 'sad', keywords: ['퇴근길', '산책', '저녁바람'], summary: '퇴근 무렵 기운이 없었지만 집 앞을 천천히 걸으며 마음이 가벼워졌어요. 산책길에서 좋았던 순간을 떠올리며 대화를 마무리했어요.' },
  3: { start: 'fear', keywords: ['친구', '약속취소', '서운함'], summary: '기다리던 약속이 취소되어 친구와의 관계가 걱정됐어요. 기대가 컸던 만큼 서운했다는 마음을 차분히 살폈어요.' },
  4: { start: 'sad', keywords: ['모임', '소외감', '메시지'], summary: '함께 가기로 한 모임에 자신만 초대받지 못해 속상했어요. 뒤늦게 본 단체 메시지에서 특히 마음에 남은 부분을 이야기했어요.' },
  5: { start: 'surprise', keywords: ['책장정리', '사진', '추억'], summary: '책장을 정리하다 오래된 사진을 발견해 잠시 놀랐어요. 사진에 얽힌 즐거운 기억을 하나씩 떠올렸어요.' },
  6: { start: 'fear', keywords: ['일정변경', '준비', '연락'], summary: '미뤄질 줄 알았던 일정이 갑자기 앞당겨져 걱정부터 들었어요. 대화를 나누면서 연락을 받았던 순간의 당황스러움을 돌아봤어요.' },
  7: { start: 'fear', keywords: ['첫발표', '동료', '격려'], summary: '첫 발표를 앞두고 말이 막힐까 봐 걱정했어요. 발표를 마친 뒤 동료가 건넨 격려를 떠올리며 뿌듯함을 느꼈어요.' },
  9: { start: 'anger', keywords: ['비', '주말계획', '아쉬움'], summary: '비 때문에 주말 계획을 접게 되어 처음에는 답답했어요. 비를 탓하던 마음에서 벗어나 기다렸던 시간이 사라진 아쉬움을 이야기했어요.' },
  10: { start: 'surprise', keywords: ['회의', '업무분담', '기준'], summary: '회의 중 상의 없이 맡은 일이 늘어나 당황했어요. 어떤 결정 과정이 부당하게 느껴졌는지 구체적으로 짚었어요.' },
  11: { start: 'happy', keywords: ['장터', '결제', '분실물'], summary: '장터 구경을 즐기던 중 계산대에서 지갑이 없다는 걸 알아차렸어요. 순간 당황해서 지나온 가게를 순서대로 떠올렸어요.' },
  12: { start: 'sad', keywords: ['요리', '따뜻한식사', '휴식'], summary: '기운이 없는 저녁이라 간단한 수프를 끓였어요. 손수 만든 따뜻한 식사가 작은 즐거움이 됐다고 이야기했어요.' },
  13: { start: 'surprise', keywords: ['마감', '우선순위', '집중'], summary: '남은 작업이 예상보다 많다는 사실을 뒤늦게 알았어요. 마감까지 충분한 시간이 있는지 걱정되어 먼저 할 일을 정리했어요.' },
  14: { start: 'disgust', keywords: ['가족', '전화', '그리움'], summary: '가족과의 통화가 짧게 끝나 마음에 걸렸어요. 대화를 돌아보니 요즘 함께 보낸 시간이 적어 그리웠다는 것을 알아차렸어요.' },
  15: { start: 'fear', keywords: ['원데이클래스', '도자기', '완성'], summary: '처음 물레를 돌리면서 그릇 모양을 잡을 수 있을지 걱정했어요. 직접 만든 작은 컵을 완성하고 기뻐했어요.' },
  17: { start: 'fear', keywords: ['달리기', '새코스', '성취'], summary: '처음 달려 보는 코스를 끝까지 갈 수 있을지 걱정했어요. 천천히 속도를 조절해 완주한 기쁨을 나눴어요.' },
  18: { start: 'surprise', keywords: ['이사', '동네', '마지막인사'], summary: '오랫동안 다닌 동네 가게가 문을 닫는다는 소식에 놀랐어요. 익숙한 풍경이 달라진다는 사실이 서글펐어요.' },
  19: { start: 'surprise', keywords: ['피드백', '말투', '존중'], summary: '예상치 못한 피드백에 순간 어떻게 답해야 할지 몰랐어요. 내용보다 전달하는 말투가 상처로 남았다고 이야기했어요.' },
  20: { start: 'fear', keywords: ['작별', '편지', '빈자리'], summary: '가까운 동료가 떠난 뒤의 일상이 걱정됐어요. 마지막에 받은 편지를 읽으며 빈자리가 크게 느껴졌어요.' },
  21: { start: 'sad', keywords: ['화분', '새잎', '돌봄'], summary: '조용히 하루를 보내다가 화분에서 새잎을 발견했어요. 매일 조금씩 돌본 일이 변화를 만들어 기뻤어요.' },
  22: { start: 'happy', keywords: ['생일', '깜짝방문', '인사'], summary: '생일 인사를 나누며 평소처럼 저녁을 보내고 있었어요. 멀리 사는 친구가 예고 없이 찾아와 무슨 말을 할지 잠시 몰랐어요.' },
  23: { start: 'anger', keywords: ['길찾기', '골목', '카페'], summary: '길을 잘못 들어 처음에는 짜증이 났어요. 덕분에 조용한 골목의 카페를 발견해 기분 좋게 하루를 마쳤어요.' },
  24: { start: 'disgust', keywords: ['야간소음', '이웃', '약속'], summary: '조용히 해 달라는 부탁이 가볍게 넘어가 마음이 상했어요. 밤늦은 소음이 반복되자 어떤 점에서 화가 났는지 이야기했어요.' },
  26: { start: 'disgust', keywords: ['팀작업', '공로', '경계'], summary: '함께 완성한 작업에서 자신의 기여가 빠져 마음이 상했어요. 비슷한 일이 반복됐다는 점을 짚으며 분노를 표현했어요.' },
  27: { start: 'anger', keywords: ['비교', '기대', '자기표현'], summary: '다른 사람과 비교하는 말을 듣고 처음에는 화가 났어요. 대화를 이어 가며 노력한 부분을 인정받지 못한 것이 상처였다고 말했어요.' },
  28: { start: 'fear', keywords: ['오디션', '결과', '기대'], summary: '오디션 결과를 기다리는 동안 긴장했어요. 아쉽다는 소식을 듣고 연습에 들인 시간과 기대를 돌아봤어요.' },
  29: { start: 'surprise', keywords: ['독서모임', '추천책', '공감'], summary: '독서 모임에서 서로 같은 장면에 주목했다는 사실에 놀랐어요. 각자의 이야기가 이어지며 함께 읽는 재미를 느꼈어요.' },
  30: { start: 'fear', keywords: ['월말', '체크리스트', '여유'], summary: '월말까지 해야 할 일을 모두 끝낼 수 있을지 걱정했어요. 마지막 항목을 지우고 여유로운 저녁을 맞아 기뻤어요.' },
  31: { start: 'surprise', keywords: ['기차표', '환승', '여행준비'], summary: '여행을 앞두고 예약한 기차의 시간이 바뀐 것을 발견했어요. 환승에 늦을까 봐 마음이 쓰여 가능한 경로를 다시 확인했어요.' },
}

export function octoberReportExample(day: number): ReportRecord | undefined {
  const original = originalEmotions[day - 1]
  if (!original) return undefined
  return {
    emotion: original === 'neutral' ? neutralExamples[day] ?? original : original,
    score: sleepScores[day - 1],
    conversation: conversations[day],
  }
}
