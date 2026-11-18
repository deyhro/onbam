import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import ts from 'typescript'

// Resolve the same extensionless TypeScript imports that Vite resolves in the app.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (context.parentURL?.endsWith('.ts') && specifier.startsWith('.') && !specifier.endsWith('.ts')) {
      return nextResolve(`${specifier}.ts`, context)
    }
    return nextResolve(specifier, context)
  },
  load(url, context, nextLoad) {
    if (!url.endsWith('/SleepScoreRing.tsx')) return nextLoad(url, context)
    const { outputText } = ts.transpileModule(readFileSync(new URL(url), 'utf8'), {
      compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext },
    })
    return { format: 'module', shortCircuit: true, source: outputText }
  },
})

const { default: SleepScoreRing } = await import('../src/features/report/components/SleepScoreRing.tsx')
const { addReportMonth, millisecondsUntilLocalMidnight, monthInfo, reportDay } = await import('../src/features/report/reportMonth.ts')
const { countReportEmotions, weeklyPoints } = await import('../src/features/report/reportStats.ts')
const { toDateKey } = await import('../src/store/sleepScore.ts')

const november = { year: 2026, month: 11 }
const date = (day, hour = 12) => new Date(2026, 10, day, hour)
const report = (day, actual = new Map(), examples = true) => monthInfo(november, actual, date(day), examples)

test('local midnight unlocks exactly the previous day, with stable existing examples', () => {
  const beforeMidnight = new Date(2026, 10, 18, 23, 59, 59, 999)
  const delay = millisecondsUntilLocalMidnight(beforeMidnight)
  assert.equal(delay, 1)
  const midnight = new Date(beforeMidnight.getTime() + delay)
  for (const day of [18, 19, 20, 21]) {
    const { records } = report(day)
    assert.equal(records[day - 2].source, 'example')
    assert.equal(records[day - 1].source, 'empty')
    assert.equal(records[day - 1].emotion, null)
    assert.equal(records[day - 1].conversation, undefined)
    assert.equal(records[day - 1].isExampleScore, true)
    assert.equal(records[day - 1].score, report(day + 1).records[day - 1].score)
    assert.equal(records[day].score, null)
    for (const skipped of [3, 8, 12, 16]) {
      assert.equal(records[skipped - 1].source, 'empty')
      assert.equal(records[skipped - 1].score, null)
      assert.equal(report(skipped).records[skipped - 1].score, null)
    }
    assert.deepEqual(records.slice(0, 17), report(18).records.slice(0, 17))
    assert.deepEqual(records, report(day).records)
  }
  assert.equal(monthInfo(november, new Map(), midnight, true).records[17].emotion, 'sad')
  assert.equal(report(18).records[17].score, 64)
  assert.equal(report(20).records[18].emotion, 'happy')
})

test('calendar and details share the finishing emotion, conversation and existing sleep score', () => {
  const actual = new Map()
  const todayKey = toDateKey(date(19))
  const calendarDay = report(19, actual).records[17]
  const details = reportDay(date(18, 0), actual, date(19), true)
  assert.deepEqual(details, calendarDay)
  assert.equal(details.emotion, 'sad')
  assert.equal(details.score, 64)
  assert.equal(details.conversation.start, 'disgust')
  assert.equal(details.conversation.keywords.length, 3)
  assert.equal(details.conversation.summary.split('.').filter(Boolean).length, 2)

  const today = report(19).records[18]
  assert.deepEqual(today, reportDay(date(19, 0), actual, date(19), true))
  assert.equal(today.score, 90)

  actual.set(todayKey, { score: 72 })
  assert.equal(report(19, actual).records[18].score, 72)
  assert.equal(report(19, actual).records[18].isExampleScore, false)
  assert.equal(report(19, actual).records[18].emotion, null)
  assert.equal(report(20, actual).records[18].score, 72)
  assert.equal(report(20, actual).records[18].emotion, 'happy')
  actual.set(todayKey, { emotion: 'anger', score: 72 })
  actual.set(toDateKey(date(18)), { emotion: 'happy' })
  const records = report(19, actual).records
  assert.equal(records[18].emotion, 'anger')
  assert.equal(records[18].score, 72)
  assert.equal(records[17].source, 'actual')
  assert.equal(records[17].conversation, undefined)
  assert.equal(records[17].score, 64)
  assert.equal(records[17].isExampleScore, true)
})

test('monthly ratios and weekly graph points update from the eligible records', () => {
  for (const [day, expectedTotal] of [[18, 13], [19, 14], [20, 15]]) {
    const { firstWeekday, records } = report(day)
    const counts = countReportEmotions(records)
    const total = counts.reduce((sum, { count }) => sum + count, 0)
    assert.equal(total, expectedTotal)
    assert.ok(Math.abs(counts.reduce((sum, { count }) => sum + count / total * 100, 0) - 100) < 1e-10)
    const week = weeklyPoints(records, firstWeekday)[2]
    assert.equal(week.positive, day === 20 ? 25 : 0)
    assert.equal(week.sleep, { 18: 64, 19: 71, 20: 72 }[day])
  }
})

test('existing scores are preserved and fallback sleep scores are stable and development-only', () => {
  const october = { year: 2026, month: 10 }
  assert.ok(monthInfo(october, new Map(), date(18), true).records.some(({ source }) => source === 'example'))
  assert.ok(monthInfo(october, new Map(), date(18), false).records.every(({ source }) => source === 'empty'))
  assert.equal(report(31).records[29].source, 'example')
  const december = { year: 2026, month: 12 }
  const fallback = monthInfo(december, new Map(), date(31), true).records[0]
  assert.ok(fallback.score >= 55 && fallback.score <= 95)
  assert.equal(fallback.emotion, null)
  assert.deepEqual(fallback, monthInfo(december, new Map(), date(32), true).records[0])
  assert.ok(monthInfo(december, new Map(), date(32), false).records.every(({ score }) => score === null))
  const actual = new Map([[toDateKey(date(20)), { emotion: 'happy' }]])
  assert.equal(report(20, actual, false).records[19].source, 'actual')
  assert.ok(report(20, actual, false).records.slice(0, 19).every(({ source }) => source === 'empty'))
})

test('month navigation crosses old fixture and year boundaries in both directions', () => {
  const october = { year: 2026, month: 10 }
  const september = addReportMonth(october, -1)
  assert.deepEqual(september, { year: 2026, month: 9 })
  assert.deepEqual(addReportMonth(september, -1), { year: 2026, month: 8 })
  assert.deepEqual(addReportMonth({ year: 2026, month: 1 }, -1), { year: 2025, month: 12 })
  assert.deepEqual(addReportMonth({ year: 2025, month: 1 }, -1), { year: 2024, month: 12 })
  assert.deepEqual(addReportMonth({ year: 100, month: 1 }, -1), { year: 99, month: 12 })

  const december = addReportMonth(november, 1)
  const january = addReportMonth(december, 1)
  assert.deepEqual(december, { year: 2026, month: 12 })
  assert.deepEqual(january, { year: 2027, month: 1 })
  for (const [month, weekday] of [[december, 2], [january, 5]]) {
    const { firstWeekday, records } = monthInfo(month, new Map(), date(18), true)
    assert.equal(firstWeekday, weekday)
    assert.equal(records.length, 31)
    assert.ok(records.every(({ emotion, score }) => emotion === null && score === null))
  }
})

test('past months show empty calendar data except for existing records', () => {
  const september = { year: 2026, month: 9 }
  const today = date(18)
  const { firstWeekday, records } = monthInfo(september, new Map(), today, true)
  assert.equal(firstWeekday, 2)
  assert.equal(records.length, 30)
  assert.deepEqual(records.map(({ date }) => date.getDate()), Array.from({ length: 30 }, (_, i) => i + 1))
  assert.ok(records.every(({ source, emotion, score }) => source === 'empty' && emotion === null && score === null))
  assert.ok(countReportEmotions(records).every(({ count }) => count === 0))
  assert.ok(weeklyPoints(records, firstWeekday).every(({ positive, sleep }) => positive === null && sleep === null))
  assert.deepEqual(reportDay(records[0].date, new Map(), today, true), records[0])
  assert.equal(monthInfo({ year: 2024, month: 2 }, new Map(), today, true).records.length, 29)

  const actual = new Map([['2026-09-01', { emotion: 'happy', score: 80 }]])
  const firstDay = monthInfo(september, actual, today, true).records[0]
  assert.equal(firstDay.source, 'actual')
  assert.equal(firstDay.emotion, 'happy')
  assert.equal(firstDay.score, 80)
})

test('sleep rings draw exact fractions with counterclockwise arrow tips and clean endpoints', () => {
  const ring = (score) => renderToStaticMarkup(createElement(SleepScoreRing, { score }))
  for (const [score, expectedX, expectedY] of [[25, 0.5, 14], [50, 14, 27.5], [75, 27.5, 14]]) {
    const markup = ring(score)
    assert.ok(markup.includes('pathLength="100"'))
    assert.ok(markup.includes('stroke-linecap="butt"'))
    assert.ok(markup.includes('transform="translate(28 0) scale(-1 1) rotate(-90 14 14)"'))
    assert.ok(markup.includes('stroke-dasharray="' + score + ' ' + (100 - score) + '"'))
    const [, x, y] = /<path[^>]*transform="translate\((\S+) (\S+)\)/.exec(markup)
    assert.ok(Math.abs(Number(x) - expectedX) < 1e-9)
    assert.ok(Math.abs(Number(y) - expectedY) < 1e-9)
  }
  assert.doesNotMatch(ring(0), /<path|color-report-fill|stroke-dasharray/)
  assert.match(ring(0), /color-report-track/)
  assert.doesNotMatch(ring(100), /<path|stroke-dasharray/)
  assert.match(ring(100), /color-report-fill/)
})

test('weekly markers preview example-only weeks and prioritize completed actual emotions', () => {
  const actual = new Map([['2026-11-02', { emotion: 'sad' }]])
  const { records, firstWeekday } = report(18, actual)
  const weeks = weeklyPoints(records, firstWeekday)
  assert.equal(weeks[0].top, 'sad')
  assert.ok(weeks[0].positive > 0)
  assert.equal(weeks[1].top, 'happy')
  assert.equal(weeks[2].top, 'fear')
  assert.equal(weeks[3].top, null)
  const production = report(18, actual, false)
  assert.equal(weeklyPoints(production.records, production.firstWeekday)[1].top, null)
})

test('weekly mode uses one final emotion per day and breaks ties by most recent date', () => {
  const actual = new Map([
    ['2026-11-02', { emotion: 'happy' }],
    ['2026-11-03', { emotion: 'fear' }],
    ['2026-11-04', { emotion: 'happy' }],
    ['2026-11-05', { emotion: 'sad' }],
    ['2026-11-06', { emotion: 'happy' }],
    ['2026-11-09', { score: 82 }],
  ])
  const snapshot = () => {
    const { records, firstWeekday } = report(18, actual, false)
    return { records, counts: countReportEmotions(records), weeks: weeklyPoints(records, firstWeekday) }
  }
  const initial = snapshot()
  assert.equal(initial.weeks[0].top, 'happy')
  assert.equal(initial.weeks[0].positive, 60)
  assert.deepEqual(initial.weeks[1], { label: '2주', top: null, positive: null, sleep: 82 })

  actual.set('2026-11-06', { emotion: 'sad' })
  const updated = snapshot()
  assert.equal(updated.records[5].emotion, 'sad')
  assert.equal(updated.counts.find(({ id }) => id === 'happy').count, 2)
  assert.equal(updated.counts.find(({ id }) => id === 'sad').count, 2)
  assert.equal(updated.counts.reduce((sum, { count }) => sum + count, 0), 5)
  assert.equal(updated.weeks[0].top, 'sad')
  assert.equal(updated.weeks[0].positive, 40)
})
