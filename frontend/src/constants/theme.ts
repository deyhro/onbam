/**
 * [constants/theme.ts] 라이트/다크 테마 전환
 * - setTheme('dark') 한 줄이면 <html data-theme="dark"> 가 되어 전체 화면 색상이 바뀜
 * - 색상 값 자체는 styles/tokens.css 에 정의
 */
export type Theme = 'light' | 'dark'

export function setTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme
}

export function getTheme(): Theme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}
