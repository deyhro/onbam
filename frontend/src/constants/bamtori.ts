/**
 * [constants/bamtori.ts] 밤토리 캐릭터 정보
 * - 밤토리 4종의 이름, 이미지, 소개 문구
 * - 이미지는 src/assets/bamtori/ (바탕화면 onbam 폴더의 원본 이미지)
 */
import danbam from '../assets/bamtori/danbam.png'
import tanbam from '../assets/bamtori/tanbam.png'
import kkulbam from '../assets/bamtori/kkulbam.png'
import byeolbam from '../assets/bamtori/byeolbam.png'

// 밤토리 ID 는 서버(user_settings.character_type) 값과 똑같은 풀네임을 사용
export type BamtoriId = 'DANBAM' | 'TANBAM' | 'KKULBAM' | 'BYEOLBAM'

export type Bamtori = {
  id: BamtoriId
  name: string
  image: string
  wish: string // 사용자가 바라는 것
  style: string // 대화 스타일
}

export const BAMTORIS: Bamtori[] = [
  { id: 'DANBAM', name: '단밤토리', image: danbam, wish: '내 이야기를 들어줘.', style: '따뜻한 위로와 경청' },
  { id: 'TANBAM', name: '탄밤토리', image: tanbam, wish: '함께 해결해 줘.', style: '차분한 정리와 현실 조언' },
  { id: 'KKULBAM', name: '꿀밤토리', image: kkulbam, wish: '나를 응원해 줘.', style: '격려와 긍정적인 대화' },
  { id: 'BYEOLBAM', name: '별밤토리', image: byeolbam, wish: '편안하게 쉬고 싶어.', style: '짧고 차분한 대화와 휴식' },
]

export const BAMTORI_BY_ID = Object.fromEntries(BAMTORIS.map((b) => [b.id, b])) as Record<BamtoriId, Bamtori>
