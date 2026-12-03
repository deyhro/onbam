/**
 * [pages/sleep] 14. 수면 만족도 조사 화면
 * - 메인 홈 화면을 뒷배경으로 두고, 그 위에 경계 없이 만족도 팝업을 띄움 (한 화면처럼 보이도록)
 *   · 어둡게 덮는 막·팝업 배경·테두리 없음. 아래쪽만 살짝 안개가 깔림
 * - 슬라이더를 움직이면 메인 화면의 하늘과 가운데 점수 숫자가 바로 바뀜 (HomePage ratingScore)
 *   · 아침(기상 시간 ~ 취침 3시간 전): 점수만큼 해가 떠오르고 하늘이 밝아짐
 *   · 밤: 점수만큼 별이 서서히 생기고, 점수를 내리면 별이 서서히 사라짐
 * - 밤토리·문구·슬라이더는 아래쪽 '제출하기' 바로 위 (위쪽은 메인 점수가 보이는 자리)
 * - 밤토리 이미지는 사용자가 고른 밤토리로 고정 (store/bamtori, 슬라이더를 움직여도 바뀌지 않음)
 * - 기상 알람을 끄면 이 화면으로 옴. '제출하기' → 점수·날짜 저장(store/sleepScore) 후 기상 루틴
 *   (뒤로 가기로 이 화면에 다시 오지 않도록 replace. 메인 홈의 하늘과 점수가 이 값으로 바뀜. TODO: 점수 서버 저장)
 */
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PrimaryButton from '../../components/common/PrimaryButton'
import { BAMTORI_BY_ID } from '../../constants/bamtori'
import { ROUTES } from '../../constants/routes'
import { useSkyMode } from '../../features/sleep/skyMode'
import { useBamtori } from '../../store/bamtori'
import { useSleepPlan } from '../../store/sleepPlan'
import { setSleepScore } from '../../store/sleepScore'
import { saveMorningCheckin } from '../../features/sleep/api'
import HomePage from '../home/HomePage'
import styles from './Sleep.module.css'

export default function SleepRatingSheetPage() {
  const navigate = useNavigate()
  const [score, setScore] = useState(72)
  const tory = BAMTORI_BY_ID[useBamtori()]
  const morning = useSkyMode(useSleepPlan()) === 'morning'

  return (
    <div className="screen">
      {/* 뒷배경: 메인 홈 (눌리지 않고 스크린리더도 읽지 않음) */}
      <div className={styles.behind} aria-hidden="true" inert>
        <HomePage ratingScore={score} />
      </div>

      <section className={`${styles.ratingPanel} ${morning ? styles.ratingMorning : ''}`} aria-label="수면 만족도 평가">
        <div className={styles.ratingHandle} aria-hidden="true">
          <span />
        </div>

        <div className={styles.ratingHead}>
          <img src={tory.image} alt="" className={styles.ratingTory} />
          <div className={styles.ratingText}>
            <h1 className={styles.ratingTitle}>어젯밤 수면, 몇 점인가요?</h1>
            <span className={styles.ratingLabel}>{morning ? '점수만큼 해가 떠올라요.' : '점수만큼 하늘에 별이 떠요.'}</span>
          </div>
        </div>

        <div className={styles.range}>
          <div className={styles.rangeTrack}>
            <div
              className={styles.rangeFill}
              aria-hidden="true"
              style={{
                background: `linear-gradient(90deg, var(--rating-fill) 0%, var(--rating-fill-end) ${score}%, var(--rating-track) ${score}%, var(--rating-track) 100%)`,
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
              aria-valuetext={`${score}점`}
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
            void saveMorningCheckin(score) // 서버에 만족도 저장 (명세 API, 서버에 없으면 기기에만 저장)
            navigate(ROUTES.ROUTINE_WAKE, { replace: true })
          }}
        >
          제출하기
        </PrimaryButton>
      </section>
    </div>
  )
}
