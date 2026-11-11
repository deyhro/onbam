/**
 * [pages/sleep] 14. 수면 만족도 조사 – 40% 바텀시트 화면
 * - 디자인 시트 "app 11-2 · 수면 만족도 조사 – 40% 시트" 기준
 * - 아침 활동 화면 위로 시트가 올라오고, 슬라이더로 0~100점 평가
 * - 점수에 따라 밤토리 캐릭터와 문구가 바뀜
 *   (40점 미만 탄밤 / 60점 미만 별밤 / 80점 미만 단밤 / 80점 이상 꿀밤)
 * - 기상 알람을 끄면 이 화면으로 옴. '제출하기' → 아침 활동 (TODO: 점수 서버 저장)
 */
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import BottomSheet from '../../components/common/BottomSheet'
import PrimaryButton from '../../components/common/PrimaryButton'
import { BAMTORI_BY_ID, type BamtoriId } from '../../constants/bamtori'
import { ROUTES } from '../../constants/routes'
import MorningActivityPage from '../morning/MorningActivityPage'
import styles from './Sleep.module.css'

function toryFor(score: number): BamtoriId {
  if (score < 40) return 'tan'
  if (score < 60) return 'byeol'
  if (score < 80) return 'dan'
  return 'kkul'
}

function labelFor(score: number) {
  if (score < 20) return '아주 별로였어요'
  if (score < 40) return '별로였어요'
  if (score < 60) return '보통이에요'
  if (score < 80) return '좋았어요'
  return '아주 좋았어요'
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

      <BottomSheet label="수면 만족도 평가" height={260} dim="strong" className={styles.ratingSheet}>
        <div className={styles.ratingHead}>
          <img src={tory.image} alt="" className={styles.ratingTory} />
          <div className={styles.ratingText}>
            <h1 className={styles.ratingTitle}>어젯밤 수면, 몇 점인가요?</h1>
            <span className={styles.ratingLabel}>{labelFor(score)}</span>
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
                background: `linear-gradient(90deg, var(--color-accent) 0%, var(--color-accent) ${score}%, var(--color-border) ${score}%, var(--color-border) 100%)`,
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

        <PrimaryButton className={styles.submit} onClick={() => navigate(ROUTES.MORNING)}>제출하기</PrimaryButton>
      </BottomSheet>
    </div>
  )
}
