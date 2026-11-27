import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createConnection } from 'node:net'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const aiDir = join(root, 'ai-server')
const frontendDir = join(root, 'frontend')
const backendDir = join(root, 'backend')
const python = join(aiDir, '.venv', 'Scripts', 'python.exe')
const colors = { green: '\x1b[32m', red: '\x1b[31m', yellow: '\x1b[33m', reset: '\x1b[0m' }
const services = [
  { label: 'AI-SERVER', port: 8000, kind: 'http', state: 'WAITING', process: null, lastError: '', errorScore: 0, logs: [], failures: 0, startedAt: 0 },
  { label: 'FRONTEND ', port: 5173, kind: 'http', state: 'WAITING', process: null, lastError: '', errorScore: 0, logs: [], failures: 0, startedAt: 0 },
  { label: 'BACKEND  ', port: 8081, kind: 'tcp', state: 'WAITING', process: null, lastError: '', errorScore: 0, logs: [], failures: 0, startedAt: 0 },
]
const [ai, frontend, backend] = services
let stopping = false
let checking = false

function colorState(state) {
  const color = state === 'CONNECT' ? colors.green : state === 'ERROR' ? colors.red : colors.yellow
  return `${color}${state}${colors.reset}`
}

function render() {
  if (process.stdout.isTTY) process.stdout.write('\x1b[2J\x1b[H')
  const errors = services.filter((service) => service.lastError || service.state === 'ERROR')
  process.stdout.write([
    '-------------------------------------',
    ...services.map((service) => `${service.label} : ${colorState(service.state)}`),
    '-------------------------------------',
    '에러 내용 :',
    ...(errors.length ? errors.map((service) => `${service.label.trim()}: ${service.lastError || '서버가 종료되었습니다.'}`) : ['없음']),
    '-------------------------------------',
    '서버 종료 : CTRL + C',
    '',
  ].join('\n'))
}

function recordLog(service, line) {
  const clean = line.replace(/\x1b\[[0-9;]*m/g, '').trim()
  if (!clean) return
  service.logs.push(clean)
  if (service.logs.length > 15) service.logs.shift()

  let score = 0
  let message = clean
  const schemaError = clean.match(/Schema validation: [^;]+/i)
  if (schemaError) {
    score = 5
    message = schemaError[0]
  } else if (/Caused by:/i.test(clean)) {
    score = 4
    message = clean.replace(/^.*?Caused by:/i, 'Caused by:')
  } else if (/\b(ERROR|FATAL|Exception|failed|EADDRINUSE|ENOTCACHED)\b/i.test(clean)) {
    score = 2
  }
  if (score >= service.errorScore) {
    service.errorScore = score
    if (score) service.lastError = message.slice(0, 260)
  }
  if (score) render()
}

function observe(child, service) {
  for (const stream of [child.stdout, child.stderr]) {
    if (!stream) continue
    stream.setEncoding('utf8')
    let pending = ''
    stream.on('data', (chunk) => {
      pending += chunk
      const lines = pending.split(/\r?\n/)
      pending = lines.pop() ?? ''
      for (const line of lines) recordLog(service, line)
    })
    stream.on('end', () => {
      if (pending) recordLog(service, pending)
    })
  }
  child.on('error', (error) => recordLog(service, error.message))
}

function cmd(command, cwd) {
  return spawn('cmd.exe', ['/d', '/c', command], {
    cwd,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}

async function setup(service, child) {
  service.process = child
  observe(child, service)
  return new Promise((resolve) => {
    child.on('close', (code) => {
      service.process = null
      if (stopping) return resolve(false)
      if (code === 0) {
        service.lastError = ''
        service.errorScore = 0
        service.state = 'WAITING'
        render()
        resolve(true)
      } else {
        service.lastError ||= `설치 실패 (코드 ${code ?? '알 수 없음'}). 마지막 로그: ${service.logs.at(-1) ?? '없음'}`
        service.state = 'ERROR'
        render()
        resolve(false)
      }
    })
  })
}

function start(service, child) {
  service.process = child
  service.startedAt = Date.now()
  service.state = 'STARTING'
  observe(child, service)
  child.on('close', (code) => {
    service.process = null
    if (stopping) return
    service.lastError ||= `서버 종료 (코드 ${code ?? '알 수 없음'}). 마지막 로그: ${service.logs.at(-1) ?? '없음'}`
    service.state = 'ERROR'
    render()
  })
  render()
}

async function checkHttp(port) {
  for (const host of ['127.0.0.1', 'localhost']) {
    try {
      const response = await fetch(`http://${host}:${port}/`, { signal: AbortSignal.timeout(1200) })
      if (response.status < 500) return true
    } catch {
      // Vite can bind localhost to IPv6 while the API binds IPv4.
    }
  }
  return false
}

function checkTcp(port) {
  return new Promise((resolve) => {
    const socket = createConnection({ host: '127.0.0.1', port })
    socket.setTimeout(1200)
    socket.once('connect', () => { socket.destroy(); resolve(true) })
    socket.once('timeout', () => { socket.destroy(); resolve(false) })
    socket.once('error', () => resolve(false))
  })
}

async function checkConnections() {
  if (checking || stopping) return
  checking = true
  try {
    for (const service of services) {
      if (!service.process || service.state === 'INSTALLING' || service.state === 'STOPPING') continue
      const connected = service.kind === 'http' ? await checkHttp(service.port) : await checkTcp(service.port)
      if (stopping || !service.process) return
      if (connected) {
        service.failures = 0
        if (service.state !== 'CONNECT') {
          service.state = 'CONNECT'
          service.lastError = ''
          service.errorScore = 0
          render()
        }
      } else {
        service.failures++
        const timedOut = Date.now() - service.startedAt > 60_000
        if ((service.state === 'CONNECT' && service.failures >= 2) || (timedOut && service.state !== 'ERROR')) {
          service.state = 'ERROR'
          service.lastError ||= `${service.port}번 포트 연결에 실패했습니다. ${service.logs.at(-1) ?? ''}`.trim()
          render()
        }
      }
    }
  } finally {
    checking = false
  }
}

function stopAll() {
  if (stopping) return
  stopping = true
  clearInterval(interval)
  for (const service of services) {
    if (!service.process?.pid) continue
    service.state = 'STOPPING'
    spawn('taskkill.exe', ['/PID', String(service.process.pid), '/T', '/F'], {
      windowsHide: true,
      stdio: 'ignore',
    })
  }
  render()
  setTimeout(() => process.exit(0), 1500)
}

const interval = setInterval(() => { void checkConnections() }, 1500)
process.on('SIGINT', stopAll)
process.on('SIGTERM', stopAll)

render()
frontend.state = 'INSTALLING'
render()
const frontendReady = await setup(frontend, cmd('npm.cmd install', frontendDir))

ai.state = 'INSTALLING'
render()
let aiReady = true
if (!existsSync(python)) {
  aiReady = await setup(ai, cmd('py -3.11 -m venv .venv', aiDir))
}
if (aiReady) {
  aiReady = await setup(ai, spawn(python, ['-c', 'import sys; sys.exit(0 if sys.version_info[:2] == (3, 11) else 1)'], {
    cwd: aiDir, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
  }))
}
if (aiReady) {
  ai.state = 'INSTALLING'
  render()
  aiReady = await setup(ai, spawn(python, ['-m', 'pip', 'install', '-r', 'requirements.txt'], {
    cwd: aiDir, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
  }))
}

if (aiReady && !stopping) {
  start(ai, spawn(python, ['-m', 'uvicorn', 'app.main:app', '--reload', '--host', '0.0.0.0', '--port', '8000'], {
    cwd: aiDir, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
  }))
}
if (frontendReady && !stopping) start(frontend, cmd('npm.cmd run dev', frontendDir))
if (!stopping) start(backend, cmd('mvnw.cmd spring-boot:run', backendDir))
void checkConnections()
