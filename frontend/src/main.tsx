/**
 * [main.tsx] 앱 진입점
 * - index.html의 #root 요소에 React 앱을 마운트
 * - 전역 스타일(index.css)을 불러옴
 * - 최상위 컴포넌트는 app/App.tsx
 */
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './app/App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
