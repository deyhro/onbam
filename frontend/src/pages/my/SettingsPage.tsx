/**
 * [pages/my] 11. 마이페이지 – 설정 화면
 * - 디자인 시트 "app 9 · 마이페이지 – 설정" 기준
 * - 대화 / 수면 / 앱·계정 3개 묶음. 토글 항목, 이동 항목(›), 음량 슬라이더로 구성
 * - '내 밤토리' → 밤토리 4종 선택 팝업(BamtoriSheet), '닉네임' → 닉네임 변경 팝업(NicknameSheet)
 * - '백색소음' → 백색소음 선택 팝업(WhiteNoiseSheet), '음량' → 백색소음 음량 (0~100)
 * - '다크모드' 토글을 켜면 setTheme('dark') 로 앱 전체가 다크 색상으로 바뀜
 * - '로그아웃' → 로그인/회원가입 화면 (뒤로 가기로 돌아오지 않도록 replace)
 * - 왼쪽 위 '뒤로' → 이전 화면
 */
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeftIcon, ChevronRightIcon } from '../../components/common/icons'
import Toggle from '../../components/common/Toggle'
import { BAMTORI_BY_ID } from '../../constants/bamtori'
import { ROUTES } from '../../constants/routes'
import { getTheme, setTheme } from '../../constants/theme'
import BamtoriSheet from '../../features/onboarding/components/BamtoriSheet'
import NicknameSheet from '../../features/settings/components/NicknameSheet'
import WhiteNoiseSheet from '../../features/settings/components/WhiteNoiseSheet'
import type { WhiteNoise } from '../../features/settings/whiteNoise'
import { setBamtori, useBamtori } from '../../store/bamtori'
import { setNickname as saveNickname, useNickname } from '../../store/nickname'
import styles from './My.module.css'

type ToggleKey = 'bedAlert' | 'wakeAlarm' | 'dark'
type Popup = 'bamtori' | 'nickname' | 'noise' | null

type Row =
  | { kind: 'toggle'; label: string; sub?: string; toggle: ToggleKey }
  | { kind: 'link'; label: string; sub?: string; value?: string; onClick?: () => void }
  | { kind: 'volume'; label: string }

export default function SettingsPage() {
  const navigate = useNavigate()
  const bamtori = useBamtori() // 고른 밤토리 (store/bamtori, 챗봇·수면 만족도 시트와 같은 값)
  // TODO: store/ 와 연결
  const nickname = useNickname()
  const [noise, setNoise] = useState<WhiteNoise>('빗소리')
  const [volume, setVolume] = useState(40)
  const [popup, setPopup] = useState<Popup>(null)
  const [on, setOn] = useState<Record<ToggleKey, boolean>>({
    bedAlert: true,
    wakeAlarm: true,
    dark: getTheme() === 'dark',
  })

  const change = (key: ToggleKey, next: boolean) => {
    setOn((prev) => ({ ...prev, [key]: next }))
    if (key === 'dark') setTheme(next ? 'dark' : 'light')
  }

  // TODO: features/auth 의 로그아웃(토큰 삭제) 연결
  const logout = () => navigate(ROUTES.LOGIN, { replace: true })

  const sections: { title: string; rows: Row[] }[] = [
    {
      title: '대화',
      rows: [
        { kind: 'link', label: '내 밤토리', value: BAMTORI_BY_ID[bamtori].name, onClick: () => setPopup('bamtori') },
        { kind: 'link', label: '닉네임', value: nickname, onClick: () => setPopup('nickname') },
      ],
    },
    {
      title: '수면',
      rows: [
        { kind: 'link', label: '취침 시간', value: '오후 11:30' },
        { kind: 'link', label: '기상 시간', value: '오전 7:00' },
        { kind: 'toggle', label: '취침 알림', sub: '취침 30분 전에 알려드려요', toggle: 'bedAlert' },
        { kind: 'toggle', label: '기상 알람', toggle: 'wakeAlarm' },
        { kind: 'link', label: '백색소음', sub: '수면모드에서 틀어 줄 소리', value: noise, onClick: () => setPopup('noise') },
        { kind: 'volume', label: '음량' },
      ],
    },
    {
      title: '앱·계정',
      rows: [
        { kind: 'toggle', label: '다크모드', toggle: 'dark' },
        { kind: 'link', label: '로그아웃', onClick: logout },
      ],
    },
  ]

  return (
    <main className={`screen ${styles.settingsPage}`}>
      <div className={styles.settingsHeader}>
        <button type="button" aria-label="뒤로" className={styles.back} onClick={() => navigate(-1)}>
          <ChevronLeftIcon size={20} />
        </button>
        <h1 className={styles.settingsTitle}>설정</h1>
      </div>

      <div className={styles.settingsScroll}>
        {sections.map((sec) => (
          <div key={sec.title} className={styles.section}>
            <span className={styles.sectionTitle}>{sec.title}</span>
            <div className={styles.sectionBox}>
              {sec.rows.map((row) => {
                if (row.kind === 'toggle') {
                  return (
                    <div key={row.label} className={styles.row}>
                      <div className={styles.rowText}>
                        <span className={styles.rowLabel}>{row.label}</span>
                        {row.sub && <span className={styles.rowSub}>{row.sub}</span>}
                      </div>
                      <Toggle label={row.label} checked={on[row.toggle]} onChange={(v) => change(row.toggle, v)} />
                    </div>
                  )
                }
                if (row.kind === 'volume') {
                  const disabled = noise === '끄기'
                  return (
                    <div key={row.label} className={styles.row}>
                      <label htmlFor="noiseVolume" className={styles.rowLabel}>
                        {row.label}
                      </label>
                      <input
                        id="noiseVolume"
                        type="range"
                        min={0}
                        max={100}
                        value={volume}
                        disabled={disabled}
                        className={styles.volume}
                        onChange={(e) => setVolume(Number(e.target.value))}
                      />
                      <span className={styles.rowValue} aria-hidden="true">
                        {volume}
                      </span>
                    </div>
                  )
                }
                return (
                  <button key={row.label} type="button" className={`${styles.row} ${styles.rowButton}`} onClick={row.onClick}>
                    <div className={styles.rowText}>
                      <span className={styles.rowLabel}>{row.label}</span>
                      {row.sub && <span className={styles.rowSub}>{row.sub}</span>}
                    </div>
                    {row.value && <span className={styles.rowValue}>{row.value}</span>}
                    <ChevronRightIcon size={16} className={styles.rowArrow} />
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </div>

      {popup === 'bamtori' && (
        <BamtoriSheet
          value={bamtori}
          onClose={() => setPopup(null)}
          onSave={(id) => {
            setBamtori(id)
            setPopup(null)
          }}
        />
      )}
      {popup === 'nickname' && (
        <NicknameSheet
          value={nickname}
          onClose={() => setPopup(null)}
          onSave={(n) => {
            saveNickname(n)
            setPopup(null)
          }}
        />
      )}
      {popup === 'noise' && (
        <WhiteNoiseSheet
          value={noise}
          onClose={() => setPopup(null)}
          onSave={(n) => {
            setNoise(n)
            setPopup(null)
          }}
        />
      )}
    </main>
  )
}
