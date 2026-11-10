/**
 * [pages/my] 11. 마이페이지 – 설정 화면
 * - 디자인 시트 "app 9 · 마이페이지 – 설정" 기준
 * - 대화 / 수면 / 앱·계정 3개 묶음. 토글 항목과 이동 항목(›)으로 구성
 * - '다크모드' 토글을 켜면 setTheme('dark') 로 앱 전체가 다크 색상으로 바뀜
 */
import { useState } from 'react'
import { ChevronLeftIcon, ChevronRightIcon } from '../../components/common/icons'
import Toggle from '../../components/common/Toggle'
import { getTheme, setTheme } from '../../constants/theme'
import styles from './My.module.css'

type ToggleKey = 'tts' | 'bedAlert' | 'wakeAlarm' | 'autoSleep' | 'dark'

type Row =
  | { label: string; sub?: string; toggle: ToggleKey }
  | { label: string; sub?: string; value?: string }

const SECTIONS: { title: string; rows: Row[] }[] = [
  {
    title: '대화',
    rows: [
      { label: '내 밤토리', value: '단밤토리' },
      { label: '음성으로 듣기', sub: '밤토리의 답장을 목소리로 들려줘요', toggle: 'tts' },
    ],
  },
  {
    title: '수면',
    rows: [
      { label: '취침 시간', value: '오후 11:30' },
      { label: '기상 시간', value: '오전 7:00' },
      { label: '취침 알림', sub: '취침 30분 전에 알려드려요', toggle: 'bedAlert' },
      { label: '기상 알람', toggle: 'wakeAlarm' },
      { label: '자동 수면모드', sub: '일정 시간 사용이 없으면 수면모드로 전환', toggle: 'autoSleep' },
    ],
  },
  {
    title: '앱·계정',
    rows: [
      { label: '다크모드', toggle: 'dark' },
      { label: '연결된 계정', value: '카카오' },
      { label: '로그아웃' },
    ],
  },
]

export default function SettingsPage() {
  const [on, setOn] = useState<Record<ToggleKey, boolean>>({
    tts: true,
    bedAlert: true,
    wakeAlarm: true,
    autoSleep: true,
    dark: getTheme() === 'dark',
  })

  const change = (key: ToggleKey, next: boolean) => {
    setOn((prev) => ({ ...prev, [key]: next }))
    if (key === 'dark') setTheme(next ? 'dark' : 'light')
  }

  return (
    <main className={`screen ${styles.settingsPage}`}>
      <div className={styles.settingsHeader}>
        <button type="button" aria-label="뒤로" className={styles.back}>
          <ChevronLeftIcon size={20} />
        </button>
        <h1 className={styles.settingsTitle}>설정</h1>
      </div>

      {SECTIONS.map((sec) => (
        <div key={sec.title} className={styles.section}>
          <span className={styles.sectionTitle}>{sec.title}</span>
          <div className={styles.sectionBox}>
            {sec.rows.map((row) => (
              <div key={row.label} className={styles.row}>
                <div className={styles.rowText}>
                  <span className={styles.rowLabel}>{row.label}</span>
                  {row.sub && <span className={styles.rowSub}>{row.sub}</span>}
                </div>
                {'toggle' in row ? (
                  <Toggle label={row.label} checked={on[row.toggle]} onChange={(v) => change(row.toggle, v)} />
                ) : (
                  <>
                    {row.value && <span className={styles.rowValue}>{row.value}</span>}
                    <ChevronRightIcon size={16} className={styles.rowArrow} />
                  </>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}
    </main>
  )
}
