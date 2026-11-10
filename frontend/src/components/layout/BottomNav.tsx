/**
 * [components/layout/BottomNav.tsx] 하단 네비게이션 (대화 / 수면 / 마이)
 * - 마이페이지 화면 하단에 고정되는 3개 탭
 * - active: 현재 선택된 탭, onSelect: 탭을 눌렀을 때 (라우터 연결 후 페이지 이동)
 */
import { ChatIcon, MoonIcon, UserIcon } from '../common/icons'
import styles from './BottomNav.module.css'

export type NavTab = 'chat' | 'sleep' | 'my'

const TABS: { id: NavTab; label: string; Icon: typeof ChatIcon }[] = [
  { id: 'chat', label: '대화', Icon: ChatIcon },
  { id: 'sleep', label: '수면', Icon: MoonIcon },
  { id: 'my', label: '마이', Icon: UserIcon },
]

type Props = {
  active: NavTab
  onSelect?: (tab: NavTab) => void
}

export default function BottomNav({ active, onSelect }: Props) {
  return (
    <nav aria-label="하단 메뉴" className={styles.nav}>
      {TABS.map(({ id, label, Icon }) => (
        <button
          key={id}
          type="button"
          aria-current={active === id ? 'page' : undefined}
          className={`${styles.item} ${active === id ? styles.active : ''}`}
          onClick={() => onSelect?.(id)}
        >
          <Icon />
          {label}
        </button>
      ))}
    </nav>
  )
}
