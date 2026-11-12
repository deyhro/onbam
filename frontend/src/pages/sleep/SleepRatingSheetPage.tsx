/**
 * [pages/sleep] 14. 수면 만족도 조사 – 40% 바텀시트 화면
 * - 디자인 시트 "app 11-2 · 수면 만족도 조사 – 40% 시트" 기준
 * - 아침 활동 화면 위로 시트가 올라오고, 슬라이더로 0~100점 평가
 * - 시트 자체가 별 하늘(StarSky): 슬라이더를 움직이면 시트 안의 별 개수가 실시간으로 바뀜
 *   (0점 별 없음 → 100점 별 가득. 디자인 시트 "0-1 · 수면 만족도 · 밤하늘" 기준)
 * - 점수에 따라 밤토리 캐릭터가 바뀜 (40점 미만 탄밤 / 60점 미만 별밤 / 80점 미만 단밤 / 80점 이상 꿀밤)
 * - 제목 아래 안내 문구로 하늘의 별을 보도록 유도, 슬라이더는 제출하기 버튼 바로 위
 * - 기상 알람을 끄면 이 화면으로 옴. '제출하기' → 점수·날짜 저장(store/sleepScore) 후 아침 활동
 *   (메인 홈의 별 하늘과 점수가 이 값으로 바뀜. TODO: 점수 서버 저장)
 */
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import BottomSheet from '../../components/common/BottomSheet'
import PrimaryButton from '../../components/common/PrimaryButton'
import StarSky from '../../components/common/StarSky'
import { BAMTORI_BY_ID, type BamtoriId } from '../../constants/bamtori'
import { ROUTES } from '../../constants/routes'
import { setSleepScore } from '../../store/sleepScore'
import MorningActivityPage from '../morning/MorningActivityPage'
import styles from './Sleep.module.css'

const SHEET_HEIGHT = 300

function toryFor(score: number): BamtoriId {
  if (score < 40) return 'tan'
  if (score < 60) return 'byeol'
  if (score < 80) return 'dan'
  return 'kkul'
}

export default function SleepRatingSheetPage() {
  const navigate = useNavigate()
  const [score, setScore] = useState(72)
  const tory = BAMTORI_BY_ID[toryFor(score)]

  return (
    <div className="screen">
      <div className={styles.behind} aria-hidden="true">
        <MorningActivityPage />
      </div>

      <BottomSheet label="수면 만족도 평가" height={SHEET_HEIGHT} dim="strong" className={styles.ratingSheet}>
        <StarSky score={score} height={SHEET_HEIGHT} glow="soft" />

        <div className={styles.ratingHead}>
          <img src={tory.image} alt="" className={styles.ratingTory} />
          <div className={styles.ratingText}>
            <h1 className={styles.ratingTitle}>어젯밤 수면, 몇 점인가요?</h1>
            <span className={styles.ratingLabel}>점수만큼 하늘에 별이 떠요</span>
          </div>
          <div className={styles.ratingScore}>
            <strong>{score}</strong>
            <span>점</span>
          </div>
        </div>

        <div className={styles.range}>
          <div className={styles.rangeTrack}>
            <div
              className={styles.rangeFill}
              aria-hidden="true"
              style={{
                background: `linear-gradient(90deg, var(--color-accent) 0%, var(--color-accent) ${score}%, var(--sky-track) ${score}%, var(--sky-track) 100%)`,
              }}
            />
            <label htmlFor="sleepScore" className="sr-only">
              수면 만족도 점수
            </label>
            <input
              id="sleepScore"
              type="range"
              min={0}
              max={100}
              step={1}
              value={score}
              className={styles.score}
              onChange={(e) => setScore(Number(e.target.value))}
            />
          </div>
          <div className={styles.rangeLabels}>
            <span>0점</span>
            <span>50점</span>
            <span>100점</span>
          </div>
        </div>

        <PrimaryButton
          variant="accent"
          className={styles.submit}
          onClick={() => {
            setSleepScore(score)
            navigate(ROUTES.MORNING)
          }}
        >
          제출하기
        </PrimaryButton>
      </BottomSheet>
    </div>
  )
}
