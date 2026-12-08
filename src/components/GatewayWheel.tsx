import { useEffect, useRef, useState } from 'react'

export const wheelGateways = ['WINDCAVE', 'ECRYPT', 'VERIFONE', 'AUTHORIZE.NET', 'ECOMMPAY', 'CONVERGE', 'PAYDOCK', 'MONERIS', 'PAYPAL', 'CONNECTED PAYMENTS'] as const

const COUNT = wheelGateways.length
const CENTER_X = 540
const CENTER_Y = 144
const RADIUS = 74
const STEP = (22 * Math.PI) / 180
const DRIFT_PER_SECOND = 0.3
const SPIN_MS = 1200
const MIN_SPIN = 3
const START_POSITION = 2

const draw = { pathLength: 1 } as const

type Spin = { from: number; to: number; start: number }

export function GatewayWheel({
  running,
  focusIndex,
  focusColor,
  hit,
}: {
  running: boolean
  focusIndex: number | null
  focusColor: string
  hit: boolean
}) {
  const [position, setPosition] = useState(START_POSITION)
  const positionRef = useRef(START_POSITION)
  const spinRef = useRef<Spin | null>(null)
  const focusRef = useRef(focusIndex)

  useEffect(() => {
    focusRef.current = focusIndex
    if (focusIndex === null) {
      spinRef.current = null
      return
    }
    const from = positionRef.current
    let to = focusIndex
    while (to - from < MIN_SPIN) to += COUNT
    spinRef.current = { from, to, start: performance.now() }
  }, [focusIndex])

  useEffect(() => {
    if (!running) {
      positionRef.current = START_POSITION
      spinRef.current = null
      setPosition(START_POSITION)
      return
    }

    let frame = 0
    let last = performance.now()
    const tick = (now: number) => {
      const elapsed = Math.max(0, (now - last) / 1000)
      last = now
      const spin = spinRef.current
      if (spin) {
        const progress = Math.min(1, Math.max(0, (now - spin.start) / SPIN_MS))
        positionRef.current = spin.from + (spin.to - spin.from) * (1 - (1 - progress) ** 3)
      } else if (focusRef.current === null) {
        positionRef.current += elapsed * DRIFT_PER_SECOND
      }
      setPosition(positionRef.current)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [running])

  const cards = wheelGateways
    .map((name, index) => {
      let offset = (((index - position) % COUNT) + COUNT) % COUNT
      if (offset > COUNT / 2) offset -= COUNT
      const angle = offset * STEP
      const depth = Math.max(0, Math.cos(angle))
      return { name, index, depth, y: CENTER_Y + RADIUS * Math.sin(Math.max(-Math.PI / 2, Math.min(Math.PI / 2, angle))) }
    })
    .sort((a, b) => a.depth - b.depth)

  return (
    <g className="schematic-wheel">
      {cards.map(({ name, index, depth, y }, order) => {
        const focused = focusIndex === index
        const isHit = focused && hit
        const visible = depth > 0.06
        return (
          <g
            key={name}
            className={`schematic-wheel-card ${isHit ? 'is-hit' : ''}`}
            transform={`translate(${CENTER_X} ${y}) scale(1 ${Math.max(depth, 0.001)})`}
            opacity={visible ? 0.15 + 0.85 * depth : 0}
            style={{ color: focused ? focusColor : '#0bda51' }}
          >
            <rect className="schematic-wheel-fill schematic-fade" x="-70" y="-16" width="140" height="32" rx="8" style={{ ['--d' as string]: '1.4s' }} />
            <rect className="schematic-gateway-halo schematic-draw" x="-70" y="-16" width="140" height="32" rx="8" style={{ ['--t' as string]: '0.45s', ['--d' as string]: `${1.35 + order * 0.04}s` }} {...draw} />
            <rect className="schematic-draw" x="-70" y="-16" width="140" height="32" rx="8" strokeWidth="1.6" style={{ ['--t' as string]: '0.45s', ['--d' as string]: `${1.35 + order * 0.04}s` }} {...draw} />
            <text className="schematic-label schematic-label-sm schematic-wheel-text schematic-fade" x="0" y="4" textAnchor="middle" style={{ ['--d' as string]: '1.7s' }}>
              {name}
            </text>
          </g>
        )
      })}
    </g>
  )
}
