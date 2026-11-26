/**
 * [vite.config.ts] 빌드 설정
 * - Vite 개발 서버 및 빌드 옵션 설정
 * - React 플러그인 사용
 */
import react from '@vitejs/plugin-react'
import { createReadStream, existsSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    {
      name: 'serve-vad-wasm-loader',
      configureServer(server) {
        // ONNX Runtime dynamically imports this .mjs with ?import. Vite rejects
        // module imports from public/, so serve the generated file before its transformer.
        server.middlewares.use((request, response, next) => {
          const path = new URL(request.url ?? '/', 'http://localhost').pathname
          const filename = path.startsWith('/vad/') ? path.slice('/vad/'.length) : ''
          if (!/^ort-wasm-[\w.-]+\.mjs$/.test(filename)) return next()
          const file = join(server.config.root, 'public', 'vad', filename)
          if (!existsSync(file)) return next()
          response.setHeader('Content-Type', 'text/javascript; charset=utf-8')
          createReadStream(file).pipe(response)
        })
      },
    },
  ],
  server: {
    port: 5173,
    strictPort: true,
  },
})
