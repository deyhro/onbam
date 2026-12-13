/**
 * [features/report/components/DailyReportPanel.tsx] 리포트 화면 아래 '그날 기록' (디자인 시트 11/27 수정 시안 5 · 6)
 * - 캘린더에서 날짜를 누르면 캘린더 아래에 바로 표시 (카드 없이 선과 여백)
 * - 같은 주의 다른 날짜를 누르면 이 영역의 내용만 그날 것으로 바뀜
 * - 값은 서버 리포트(GET /reports/daily, features/report/api.ts)가 오면 그 값, 아니면 기기 저장값
 * - 순서: 날짜 제목 → 수면 만족도 → 실천한 루틴 → 대화 기록
 *   · 실천한 루틴: 취침 · 기상 두 줄에 '실천 수 / 고른 수'. 꺾쇠를 누르면 세부 루틴이 펼쳐짐
 *     (이모지는 루틴 화면 그대로, 실천한 루틴은 체크 · 안 한 루틴은 흐린 글자만)
 *   · 대화 기록: 하루에 대화한 만큼 제목 줄('11월 23일 오후 9:12')이 쌓임. 제목 줄은 항상 한데 모아 두고,
 *     고른 대화의 내용(대화 요약 → 감정 완화 → 마음 흐름 → 채팅별 감정 분석)은 목록 바로 아래에 보여줌
 *     처음에는 마지막 대화가 골라져 있음
 * - 기록이 하나도 없는 날: 밤토리 + '이날은 남은 기록이 없어요' 안내
 */
import { Fragment, useState } from 'react'
import { BAMTORI_BY_ID } from '../../../constants/bamtori'
import type { RoutineKind } from '../../../constants/routines'
import { useBamtori } from '../../../store/bamtori'
import { readDailySleepScore, toDateKey } from '../../../store/sleepScore'
import { conversationChange } from '../emotionRecovery'
import type { ConversationDetails, ReportDay } from '../reportDay'
import { readDayRoutines, type ReportRoutineItem } from '../reportRoutines'
import EmotionTurnRadar from './EmotionTurnRadar'
import ArousalTimeline from './ArousalTimeline'
import EmotionReliefChart from './EmotionReliefChart'
import styles from './DailyReportPanel.module.css'

type Props = {
  day: ReportDay
  isToday: boolean
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']

/**
 * 대화 제목의 날짜 · 시각 (예: '11월 24일 01:30', 24시 기준 · 11/30 변경)
 * - 날짜: 실제 대화한 날짜(startedDate). 없으면 리포트 날짜
 *   (새벽 대화는 전날 리포트에 들어가서, 11/23 리포트에도 '11월 24일 01:30'으로 보임)
 * - 시각: 서버가 준 'HH:MM' 그대로 (오전/오후로 바꾸지 않음)
 */
function conversationTitle(conversation: ConversationDetails, reportDate: Date) {
  const [, month, day] = conversation.startedDate?.split('-').map(Number)
    ?? [0, reportDate.getMonth() + 1, reportDate.getDate()]
  return `${month}월 ${day}일${conversation.startedAt ? ` ${conversation.startedAt}` : ''}`
}
const ROUTINE_NAME: Record<RoutineKind, string> = { bed: '취침 루틴', wake: '기상 루틴' }

const CHANGE_SHORT = { better: '완화', same: '유지', worse: '악화' } as const // 감정 완화 차트와 같은 판정 (emotionRecovery)

function ChevronIcon({ up }: { up: boolean }) {
  return (
    <svg className={styles.chevron} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d={up ? 'm6 15 6-6 6 6' : 'm6 9 6 6 6-6'} />
    </svg>
  )
}

/** 실천한 루틴 한 줄 (취침 또는 기상). 꺾쇠를 누르면 세부 루틴 */
function RoutineRow({ kind, items }: { kind: RoutineKind; items: ReportRoutineItem[] }) {
  const [open, setOpen] = useState(false)
  const done = items.filter((item) => item.done).length
  if (items.length === 0) return null
  return (
    <div>
      <button type="button" className={styles.routineRow} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <i className={`${styles.routineDot} ${styles[kind]}`} aria-hidden="true" />
        <b>{ROUTINE_NAME[kind]}</b>
        <span className={styles.routineCount} aria-label={`${items.length}개 중 ${done}개 실천`}>
          {done} <em>/ {items.length}</em>
        </span>
        <ChevronIcon up={open} />
      </button>
      {open && (
        <ul className={styles.routineItems} aria-label={`${ROUTINE_NAME[kind]} 세부`}>
          {items.map((item) => (
            <li key={item.id} className={`${styles.routineItem} ${item.done ? '' : styles.routineSkipped}`}>
              <span className={styles.routineEmoji} aria-hidden="true">{item.emoji}</span>
              <span className={styles.routineLabel}>{item.label}</span>
              {/* 실천한 루틴만 체크, 안 한 루틴은 비워 둠 */}
              {item.done && (
                <svg className={styles.routineCheck} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="실천함">
                  <path d="m5 12.5 4.5 4.5L19 7.5" />
                </svg>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** 고른 대화의 내용: 대화 요약 → 감정 완화 → 마음 흐름 → 채팅별 감정 분석 */
function ConversationDetail({ conversation, open }: { conversation: ConversationDetails; open: boolean }) {
  const bamtori = conversation.bamtori ? BAMTORI_BY_ID[conversation.bamtori] : null
  return (
    <div className={styles.conversationDetail}>
      {/* 대화 요약: 이름표 옆에 대화한 밤토리 */}
      <div className={styles.block}>
        <span className={styles.label}>
          대화 요약
          {bamtori && (
            <>
              <img src={bamtori.image} alt="" className={styles.labelTory} />
              <span className={styles.labelToryName}>{bamtori.name}와 대화</span>
            </>
          )}
        </span>
        <p className={styles.summary}>{conversation.summary ?? '대화 요약 기록이 없어요.'}</p>
      </div>

      <div className={styles.block}>
        <span className={styles.label}>감정 완화</span>
        <EmotionReliefChart conversation={conversation} />
      </div>

      <ArousalTimeline turns={conversation.emotionTurns ?? []} open={open} />

      {conversation.emotionTurns && conversation.emotionTurns.length > 0 && (
        <div className={styles.block}>
          <span className={styles.label}>채팅별 감정 분석</span>
          <EmotionTurnRadar key={`${conversation.startedDate} ${conversation.startedAt}`} turns={conversation.emotionTurns} open={open} />
        </div>
      )}
    </div>
  )
}

export default function DailyReportPanel({ day, isToday }: Props) {
  const { date, score, conversations } = day
  const myBamtori = BAMTORI_BY_ID[useBamtori()]
  const heading = `${date.getMonth() + 1}월 ${date.getDate()}일 ${WEEKDAYS[date.getDay()]}요일`
  const { error } = readDailySleepScore(toDateKey(date))
  // 그날 루틴: 기록에 있으면 그 값(10월 예시), 없으면 이 기기에 저장된 루틴 기록
  const routineItems = (kind: RoutineKind) => day.routines?.[kind] ?? readDayRoutines(kind, date)
  const bedItems = routineItems('bed')
  const wakeItems = routineItems('wake')
  const routines = [...bedItems, ...wakeItems]
  const hasRoutines = routines.length > 0 // 고른 루틴이 있음 → '실천한 루틴' 줄을 보여줌
  const didRoutine = routines.some((item) => item.done) // 그날 실천한 루틴이 하나라도 있음 → 기록이 있는 날
  const hasConversation = day.emotion !== null || conversations.length > 0

  // 펼친 대화 (그 날짜에서 누른 순번, -1 = 모두 접힘). 처음이거나 다른 날짜로 바뀌면 마지막 대화가 펼쳐짐
  // 펼친 대화의 제목을 다시 누르면 접힘, 다른 대화를 누르면 그 대화가 펼쳐짐
  const dateKey = toDateKey(date)
  const [picked, setPicked] = useState<{ dateKey: string; index: number } | null>(null)
  const selected = picked?.dateKey === dateKey ? picked.index : conversations.length - 1
  const setSelected = (index: number) => setPicked({ dateKey, index: index === selected ? -1 : index })
  const current = selected >= 0 ? conversations[Math.min(selected, conversations.length - 1)] : undefined

  return (
    // aria-live: 다른 날짜를 누르면 바뀐 내용을 화면 낭독기가 알려 줌
    <section className={styles.panel} aria-label={`${heading} 기록`} aria-live="polite">
      <div className={styles.titleRow}>
        <h2 className={styles.title}>{heading}</h2>
      </div>

      {/* 기록이 하나도 없는 날: 상자 없이 가운데 안내 */}
      {!hasConversation && score === null && !didRoutine ? (
        <div className={styles.empty} role="status">
          <img src={myBamtori.image} alt="" className={styles.emptyImage} />
          <p className={styles.emptyTitle}>{isToday ? '아직 오늘의 기록이 없어요.' : '이날은 남은 기록이 없어요.'}</p>
          <p className={styles.emptyText} role={error ? 'alert' : undefined}>
            {error ? '수면 기록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
              : isToday ? <>오늘 밤 밤토리와 이야기를 나누면<br />여기에 기록이 채워져요.</>
              : <>밤토리와 대화하거나 아침에 수면 만족도를 남기면<br />여기에서 다시 볼 수 있어요.</>}
          </p>
        </div>
      ) : (
        <>
          {/* 수면 만족도: 이름표 + 값 한 줄 (점수는 기본 남색) */}
          <div className={styles.kv}>
            <span>수면 만족도</span>
            {score === null
              ? <span className={styles.none} role={error ? 'alert' : undefined}>{error ? '불러오지 못했어요.' : '기록 없음'}</span>
              : <b className={styles.score}>{score}점</b>}
          </div>

          {/* 실천한 루틴 */}
          <div className={styles.block}>
            <span className={styles.label}>실천한 루틴</span>
            {hasRoutines ? (
              <div className={styles.routineList}>
                {/* key: 날짜가 바뀌면 펼침 상태를 처음(접힘)으로 */}
                <RoutineRow key={`bed-${dateKey}`} kind="bed" items={bedItems} />
                <RoutineRow key={`wake-${dateKey}`} kind="wake" items={wakeItems} />
              </div>
            ) : <p className={styles.none}>고른 루틴이 없어요.</p>}
          </div>

          {/* 대화 기록: 펼친 내용은 해당 대화 제목 바로 아래에 표시 */}
          <div className={styles.block}>
            <span className={styles.label}>대화 기록{conversations.length > 0 ? ` ${conversations.length}번` : ''}</span>
            {conversations.length === 0 ? <p className={styles.none}>대화 기록이 없어요.</p> : (
                <div className={styles.conversationList}>
                  {conversations.map((conversation, index) => {
                    const open = conversation === current
                    const bamtori = conversation.bamtori ? BAMTORI_BY_ID[conversation.bamtori] : null
                    const change = conversationChange(conversation)
                    const isLast = index === conversations.length - 1
                    const sub = [bamtori ? `${bamtori.name}와 대화` : '', isLast ? '마지막 대화' : change ? CHANGE_SHORT[change] : '']
                      .filter(Boolean).join(' · ')
                    return (
                      <Fragment key={`${dateKey}-${conversation.startedAt ?? ''}-${index}`}>
                        <button
                          type="button"
                          className={`${styles.conversationRow} ${open ? styles.conversationOpen : ''}`}
                          aria-expanded={open}
                          onClick={() => setSelected(index)}
                        >
                          <span className={styles.conversationTitle}>
                            <b>{conversationTitle(conversation, date)}</b>
                            {sub && <small>{sub}</small>}
                          </span>
                          <ChevronIcon up={open} />
                        </button>
                        <div
                          className={`${styles.conversationReveal} ${open ? styles.conversationRevealOpen : ''}`}
                          aria-hidden={!open}
                          inert={!open}
                        >
                          <div className={styles.conversationRevealInner}>
                            <ConversationDetail conversation={conversation} open={open} />
                          </div>
                        </div>
                      </Fragment>
                    )
                  })}
                </div>
            )}
          </div>
        </>
      )}
    </section>
  )
}
