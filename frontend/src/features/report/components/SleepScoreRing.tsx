const CENTER = 14
const RADIUS = 13.5

export default function SleepScoreRing({
  score,
  className,
  legend = false,
}: { score: number; className?: string; legend?: boolean }) {
  const hasArrow = score > 0 && score < 100
  const endAngle = -90 - score * 3.6
  const radians = endAngle * Math.PI / 180
  const x = CENTER + RADIUS * Math.cos(radians)
  const y = CENTER + RADIUS * Math.sin(radians)

  return (
    <svg className={className} viewBox={legend ? '-2 -2 32 32' : '0 0 28 28'} aria-hidden="true" overflow="visible">
      <circle cx={CENTER} cy={CENTER} r={RADIUS} fill="none" stroke="var(--color-report-track)" />
      {score > 0 && (
        <circle
          cx={CENTER}
          cy={CENTER}
          r={RADIUS}
          fill="none"
          stroke="var(--color-report-fill)"
          strokeLinecap="butt"
          pathLength={100}
          strokeDasharray={hasArrow ? `${score} ${100 - score}` : undefined}
          transform="translate(28 0) scale(-1 1) rotate(-90 14 14)"
        />
      )}
      {hasArrow && (
        <path
          d={legend ? 'M 0 0 L -6 -3 L -6 3 Z' : 'M 0 0 L -3.5 -2 L -3.5 2 Z'}
          fill="var(--color-report-fill)"
          transform={`translate(${x} ${y}) rotate(${endAngle - 90})`}
        />
      )}
    </svg>
  )
}
