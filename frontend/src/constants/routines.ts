/**
 * [constants/routines.ts] 루틴 목록과 토리 안내 문구
 * - 취침 전 루틴(bed) 10개 → 달밤토리가 안내 / 기상 루틴(wake) 10개 → 깐밤토리가 안내
 * - emoji: 목록 카드 왼쪽에 보이는 이모지 (직접 추가한 루틴은 CUSTOM_EMOJI)
 * - guide: 루틴을 눌렀을 때 팝업에서 토리가 말해 주는 방법 설명 (존댓말, 말풍선 4줄 안)
 * - id 는 저장(store/routine)에 쓰이므로 바꾸지 말 것 (문구는 바꿔도 됨)
 * - 토리 이미지는 src/assets/bamtori/ (바탕화면 onbam 폴더의 원본)
 */
import dalbamTori from '../assets/bamtori/dalbam_tori.png'
import kkanbamTori from '../assets/bamtori/kkanbam_tori.png'

export type RoutineKind = 'bed' | 'wake'

// serverId: 서버 루틴 번호 (routineId = DB routine_list.routine_no)
//   추천 루틴: 1~10 취침(bed), 11~20 기상(wake) 고정 / 직접 추가 루틴: 서버에 저장한 뒤 받은 번호(21번부터)
//   아직 서버에 못 올린 직접 추가 루틴만 없음
export type Routine = { id: string; label: string; emoji?: string; guide?: string; serverId?: number }

export const ROUTINE_TORI: Record<RoutineKind, { name: string; image: string }> = {
  bed: { name: '달밤토리', image: dalbamTori },
  wake: { name: '깐밤토리', image: kkanbamTori },
}

export const RECOMMENDED_ROUTINES: Record<RoutineKind, Routine[]> = {
  bed: [
    {
      id: 'bed-light',
      serverId: 1,
      emoji: '💡',
      label: '조명 은은하게 낮추기',
      guide: '잠들기 30분 전부터 방 불을 하나씩 꺼 보세요. 은은한 스탠드 하나면 충분해요. 주변이 어두워지면 몸이 ‘이제 잘 시간이구나’ 하고 알아차려요.',
    },
    {
      id: 'bed-bath',
      serverId: 2,
      emoji: '🚿',
      label: '따뜻한 물로 샤워하기',
      guide: '잠들기 1~2시간 전에 따뜻한 물로 10분쯤 씻어 보세요. 씻고 나서 몸이 천천히 식을 때 스르르 졸음이 찾아와요.',
    },
    {
      id: 'bed-bedding',
      serverId: 3,
      emoji: '🛏️',
      label: '잠자리 포근하게 정돈하기',
      guide: '이불을 한 번 털어서 반듯하게 펴고, 베개도 톡톡 두드려 주세요. 포근한 자리가 기다리고 있으면 눕는 순간이 더 좋아져요.',
    },
    {
      id: 'bed-relax',
      serverId: 4,
      emoji: '💆',
      label: '몸의 긴장 풀어주기',
      guide: '누워서 발끝에 힘을 꽉 줬다가 후— 하고 풀어 주세요. 종아리, 허벅지, 어깨까지 차례로 해 보세요. 몸이 이불 속으로 스르륵 녹아들 거예요.',
    },
    {
      id: 'bed-thanks',
      serverId: 5,
      emoji: '🙏',
      label: '감사한 일 하나 떠올리기',
      guide: '오늘 고마웠던 일 하나만 떠올려 보세요. 따뜻한 차 한 잔, 누군가의 인사처럼 아주 작은 것도 괜찮아요. 마음이 말랑해질 거예요.',
    },
    {
      id: 'bed-read',
      serverId: 6,
      emoji: '📖',
      label: '잠들기 전 책 몇 장 읽기',
      guide: '휴대폰은 내려 두고 종이책을 몇 장만 넘겨 보세요. 신나는 이야기보다 잔잔한 책이 좋아요. 눈꺼풀이 무거워지면 그대로 덮어요.',
    },
    {
      id: 'bed-breath',
      serverId: 7,
      emoji: '😮‍💨',
      label: '천천히 깊게 호흡하기',
      guide: '코로 넷을 세며 들이쉬고, 입으로 여섯을 세며 천천히 내쉬어 보세요. 열 번만 같이 해 봐요. 내쉴 때마다 오늘 하루가 조금씩 빠져나가요.',
    },
    {
      id: 'bed-clothes',
      serverId: 8,
      emoji: '👕',
      label: '내일 입을 옷 챙겨두기',
      guide: '내일 입을 옷을 미리 골라서 의자에 걸어 두세요. 아침에 고민할 거리가 하나 줄면 마음 놓고 푹 잘 수 있어요.',
    },
    {
      id: 'bed-room',
      serverId: 9,
      emoji: '🌡️',
      label: '침실 온도·환기 확인하기',
      guide: '창문을 5분만 열어서 공기를 바꿔 주고, 방은 살짝 서늘하게 맞춰 보세요. 18~22도쯤이면 잠들기 딱 좋아요.',
    },
    {
      id: 'bed-praise',
      serverId: 10,
      emoji: '🤗',
      label: '나에게 “수고했어” 말하기',
      guide: '눈을 감고 ‘오늘도 수고했어’ 하고 말해 주세요. 소리 내서 말하면 더 좋아요. 오늘의 당신은 충분히 잘했어요.',
    },
  ],
  wake: [
    {
      id: 'wake-stretch',
      serverId: 11,
      emoji: '🤸',
      label: '온몸 쭉쭉 스트레칭하기',
      guide: '누운 채로 두 팔은 위로, 발끝은 아래로 쭉 뻗어서 기지개를 크게 세 번 켜 보세요. 일어나서 목과 어깨도 천천히 돌려 주면 몸이 반짝 깨어나요.',
    },
    {
      id: 'wake-sun',
      serverId: 12,
      emoji: '🌅',
      label: '커튼 열고 햇살 받기',
      guide: '일어나자마자 커튼부터 활짝 열어 보세요. 햇살을 5분만 받아도 몸속 시계가 ‘아침이다!’ 하고 맞춰져요. 오늘 밤 잠도 더 잘 와요.',
    },
    {
      id: 'wake-water',
      serverId: 13,
      emoji: '💧',
      label: '물 한 잔 마시기',
      guide: '자는 동안 몸이 목말랐을 거예요. 미지근한 물 한 잔을 천천히 마셔 보세요. 몸 구석구석이 깨어나는 게 느껴질 거예요.',
    },
    {
      id: 'wake-air',
      serverId: 14,
      emoji: '🪟',
      label: '창문 열고 아침 공기 마시기',
      guide: '창문을 열고 바깥 공기를 크게 한 번 들이마셔 보세요. 코끝이 시원해지면서 머리가 맑아져요. 딱 1분이면 충분해요.',
    },
    {
      id: 'wake-walk',
      serverId: 15,
      emoji: '🚶',
      label: '가볍게 아침 산책하기',
      guide: '집 앞을 10분만 가볍게 걸어 보세요. 햇살도 받고 바람도 느껴 보세요. 다녀오면 기분이 한결 가벼워질 거예요.',
    },
    {
      id: 'wake-bedding',
      serverId: 16,
      emoji: '🛏️',
      label: '이불 반듯하게 정리하기',
      guide: '일어나면 이불부터 반듯하게 개 보세요. 오늘의 첫 번째 일을 벌써 해낸 거예요. 작은 성공으로 하루를 여는 거죠.',
    },
    {
      id: 'wake-goal',
      serverId: 17,
      emoji: '🎯',
      label: '오늘의 작은 목표 정하기',
      guide: '오늘 꼭 하고 싶은 일 딱 하나만 정해 보세요. 거창하지 않아도 돼요. ‘점심 맛있게 먹기’도 멋진 목표예요.',
    },
    {
      id: 'wake-read',
      serverId: 18,
      emoji: '📚',
      label: '책 몇 장 읽기',
      guide: '아침에 책 몇 장 읽어 보는 건 어때요? 마음에 드는 문장 하나가 하루 종일 힘이 돼 줄 거예요. 5분이면 충분해요.',
    },
    {
      id: 'wake-breakfast',
      serverId: 19,
      emoji: '🍳',
      label: '아침 식사 챙겨 먹기',
      guide: '아침은 꼭 챙겨 드세요. 바나나 하나, 요거트 한 컵이라도 좋아요. 몸에 부릉부릉 시동을 걸어 줄 거예요.',
    },
    {
      id: 'wake-meditate',
      serverId: 20,
      emoji: '🧘',
      label: '5분 명상하기',
      guide: '편하게 앉아서 눈을 감고, 숨이 들어오고 나가는 걸 5분만 느껴 보세요. 딴생각이 나면 ‘그렇구나’ 하고 다시 숨으로 돌아오면 돼요.',
    },
  ],
}

/** 직접 추가한 루틴의 이모지 */
export const CUSTOM_EMOJI: Record<RoutineKind, string> = { bed: '🌙', wake: '🌱' }

/** 직접 추가한 루틴을 눌렀을 때 토리가 하는 말 */
export const CUSTOM_GUIDE: Record<RoutineKind, string> = {
  bed: '오늘도 나만의 속도로 마무리해 보세요. 작은 실천 하나로 오늘 밤이 더 포근해질 거예요.',
  wake: '오늘도 나만의 속도로 시작해 보세요. 작은 실천 하나로 오늘 하루가 더 반짝일 거예요.',
}

/** 직접 추가하는 루틴 문구의 최대 길이 */
export const CUSTOM_ROUTINE_MAX = 20
