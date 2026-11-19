/**
 * [vite.config.ts] 빌드 설정
 * - Vite 개발 서버 및 빌드 옵션 설정
 * - React 플러그인 사용
 */
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
  },
})
