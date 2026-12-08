import { useState } from 'react'
import { CodeSnippet } from './CodeSnippet'

type Configuration = 'base' | 'mail'
type MarkerKey = 'takeoff' | 'landing' | 'zeroFuel'

type Marker = {
  key: MarkerKey
  label: string
  shortLabel: string
  value: string
  x: number
  y: number
  color: string
  shape: 'diamond' | 'square' | 'circle'
  outOfLimits: boolean
}

type SeatAssignment = {
  row: number
  seat: string
}

type ConfigurationData = {
  name: string
  status: string
  statusColor: string
  envelope: string
  markers: Marker[]
  assignments: SeatAssignment[]
  seatMax: number
}

const configurations: Record<Configuration, ConfigurationData> = {
  base: {
    name: 'Base',
    status: 'IN LIMITS',
    statusColor: '#0bda51',
    envelope: 'M24 120 L24 76 L84 28 L188 28 L188 120 Z',
    markers: [
      { key: 'takeoff', label: 'Takeoff COG', shortLabel: 'TO COG', value: '5598.5', x: 108, y: 63, color: '#0bda51', shape: 'diamond', outOfLimits: false },
      { key: 'landing', label: 'Landing COG', shortLabel: 'LDG COG', value: '5580.92', x: 96, y: 77, color: '#149bfe', shape: 'square', outOfLimits: false },
      { key: 'zeroFuel', label: 'Zero-fuel COG', shortLabel: 'ZF COG', value: '5580.55', x: 97, y: 87, color: '#ee4b2b', shape: 'circle', outOfLimits: false },
    ],
    assignments: [
      { row: 4, seat: '4A' },
      { row: 5, seat: '5A' },
      { row: 5, seat: '5B' },
      { row: 7, seat: '7A' },
      { row: 7, seat: '7B' },
    ],
    seatMax: 21
  },
  mail: {
    name: 'Mail',
    status: 'OUT OF LIMITS',
    statusColor: '#ff4f5e',
    envelope: 'M24 120 L24 68 L78 40 L188 22 L188 120 Z',
    markers: [
      { key: 'takeoff', label: 'Takeoff COG', shortLabel: 'TO COG', value: '5489.99', x: 102, y: 30, color: '#0bda51', shape: 'diamond', outOfLimits: true },
      { key: 'landing', label: 'Landing COG', shortLabel: 'LDG COG', value: '5462', x: 68, y: 34, color: '#149bfe', shape: 'square', outOfLimits: true },
      { key: 'zeroFuel', label: 'Zero-fuel COG', shortLabel: 'ZF COG', value: '5450.75', x: 49, y: 62, color: '#ee4b2b', shape: 'circle', outOfLimits: false },
    ],
    assignments: [
      { row: 3, seat: '3A' },
      { row: 3, seat: '3B' },
      { row: 4, seat: '4A' },
      { row: 4, seat: '4B' },
      { row: 4, seat: '4C' },
    ],
    seatMax: 12
  },
}

const seatRows = Array.from({ length: 7 }, (_, index) => index + 1)
const seatColumns = ['A', 'B', 'C']

function markerPath(marker: Marker): string {
  if (marker.shape === 'diamond') {
    return `M${marker.x} ${marker.y - 4} L${marker.x + 4} ${marker.y} L${marker.x} ${marker.y + 4} L${marker.x - 4} ${marker.y} Z`
  }
  return ''
}

function WeightBalanceGraph({ data }: { data: ConfigurationData }) {
  const [hoveredMarker, setHoveredMarker] = useState<MarkerKey | null>(null)
  const hovered = data.markers.find((marker) => marker.key === hoveredMarker)

  return (
    <div className="relative min-w-0 rounded-DEFAULT bg-transparent p-space-sm md:p-space-md">
      <div className="flex items-center justify-between gap-2 font-label-tech text-label-tech">
        <span className="text-outline">CG ENVELOPE // ARM × WEIGHT</span>
        <span className="text-outline-variant">KG</span>
      </div>
      <div className="relative mt-space-sm">
        <svg className="mx-auto block h-56 w-full overflow-visible" viewBox="0 0 220 150" role="img" aria-label={`${data.name} configuration center of gravity envelope`}>
          <g className="cog-grid" strokeWidth="0.55">
            <line x1="24" y1="24" x2="24" y2="120" />
            <line x1="76" y1="24" x2="76" y2="120" />
            <line x1="130" y1="24" x2="130" y2="120" />
            <line x1="188" y1="24" x2="188" y2="120" />
            <line x1="24" y1="40" x2="188" y2="40" />
            <line x1="24" y1="72" x2="188" y2="72" />
            <line x1="24" y1="104" x2="188" y2="104" />
            <line x1="24" y1="120" x2="188" y2="120" />
          </g>
          <path className="cog-envelope" d={data.envelope} stroke="#ff3131" strokeWidth="1.8" />
          <path d={data.envelope} fill="none" stroke="#ff3131" strokeWidth="0.8" strokeDasharray="3 2" opacity="0.8" />
          <text className="cog-axis" x="24" y="134" fontSize="7" textAnchor="middle" fontFamily="ui-monospace, monospace">5420</text>
          <text className="cog-axis" x="130" y="134" fontSize="7" textAnchor="middle" fontFamily="ui-monospace, monospace">5620</text>
          <text className="cog-axis" x="188" y="134" fontSize="7" textAnchor="middle" fontFamily="ui-monospace, monospace">5740</text>
          <text className="cog-axis" x="18" y="121" fontSize="7" textAnchor="end" fontFamily="ui-monospace, monospace">3799</text>
          <text className="cog-axis" x="18" y="73" fontSize="7" textAnchor="end" fontFamily="ui-monospace, monospace">5190</text>
          <text className="cog-axis" x="18" y="25" fontSize="7" textAnchor="end" fontFamily="ui-monospace, monospace">7350</text>
          {data.markers.map((marker) => (
            <g
              key={marker.key}
              role="img"
              aria-label={`${marker.label}: ${marker.value} kilograms`}
              className="cursor-help"
              onMouseEnter={() => setHoveredMarker(marker.key)}
              onMouseLeave={() => setHoveredMarker(null)}
            >
              <title>{`${marker.label}: ${marker.value} kg`}</title>
              {marker.shape === 'diamond' && <path d={markerPath(marker)} fill={marker.color} />}
              {marker.shape === 'square' && <rect x={marker.x - 3.5} y={marker.y - 3.5} width="7" height="7" fill={marker.color} />}
              {marker.shape === 'circle' && <circle cx={marker.x} cy={marker.y} r="4" fill={marker.color} />}
            </g>
          ))}
        </svg>
        {hovered && (
          <div className="pointer-events-none absolute right-2 top-2 rounded border border-outline-variant/30 bg-surface-container-highest/95 px-2 py-1.5 font-label-tech text-[10px] shadow-lg">
            <div className="text-on-surface">{hovered.label}</div>
            <div className="signal-ink" style={{ ['--signal' as string]: hovered.color }}>{hovered.value} kg</div>
          </div>
        )}
      </div>
      <div className="mt-1 flex justify-between font-label-tech text-[10px] text-outline">
        <span>FWD</span>
        <span>ARM, IN</span>
        <span>AFT</span>
      </div>
      <div className="mt-space-sm flex flex-wrap gap-x-space-md gap-y-2 border-t border-outline-variant/20 pt-space-sm">
        {data.markers.map((marker) => (
          <div key={marker.key} className="signal-ink flex items-center gap-1.5 font-label-tech text-[10px]" style={{ ['--signal' as string]: marker.color }}>
            <span className={`inline-block h-2 w-2 ${marker.shape === 'diamond' ? 'rotate-45 rounded-[1px]' : marker.shape === 'square' ? 'rounded-[1px]' : 'rounded-full'}`} style={{ backgroundColor: marker.color }} />
            <span>{marker.shortLabel}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function SeatingChart({ data }: { data: ConfigurationData }) {
  const assignedSeats = new Set(data.assignments.map((assignment) => assignment.seat))
  return (
    <div className="min-w-0 rounded-DEFAULT bg-transparent p-space-sm md:p-space-md">
      <div className="flex items-center justify-between gap-2 font-label-tech text-label-tech">
        <span className="text-outline">CABIN SEATING CHART</span>
        <span className="text-outline-variant">{data.assignments.length} PAX / {data.seatMax} MAX</span>
      </div>
      <div className="relative mt-space-sm overflow-hidden rounded-[28px] border border-primary/25 bg-transparent px-3 py-3 shadow-[inset_0_0_24px_var(--inset-glow)]">
        <div className="absolute left-[8%] right-[8%] top-1/2 h-px -translate-y-1/2 bg-primary/15" />
        <div className="relative grid grid-cols-7 gap-1">
          {seatRows.map((row) => (
            <div key={row} className="flex min-w-0 flex-col gap-1">
              {seatColumns.map((column) => {
                const seat = `${row}${column}`
                const assigned = assignedSeats.has(seat)
                const mailSpace = data.name === 'Mail' && row > 4
                return (
                  <div key={seat} className={`flex min-h-7 items-center justify-center rounded-sm font-label-tech text-[9px] transition-colors ${mailSpace ? 'bg-secondary/10 text-transparent' : assigned ? 'bg-primary/25 text-primary' : 'bg-surface-container-low text-outline'}`} aria-hidden={mailSpace}>
                    {mailSpace ? null : seat}
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-space-sm flex flex-wrap items-center justify-between gap-x-3 gap-y-1 font-label-tech text-[10px] text-outline">
        <span className="inline-flex items-center gap-2"><span className="h-2 w-2 rounded-sm bg-primary" />Assigned seats</span>
        {data.name === 'Mail' && <span className="text-secondary">MAIL SPACE</span>}
      </div>
    </div>
  )
}

export function WeightBalanceExample() {
  const [configuration, setConfiguration] = useState<Configuration>('base')
  const data = configurations[configuration]

  return (
    <div className="flex min-w-0 flex-col gap-space-md">
      <div className="flex flex-wrap items-center justify-between gap-space-sm">
        <div>
          <div className="font-label-tech text-label-tech text-outline">AIRCRAFT COG CALCULATOR // FLIGHT 123</div>
          <div className="mt-1 font-body-sm text-body-sm text-on-surface-variant">Weight-and-balance profile with configuration-specific seating and envelope limits.</div>
        </div>
        <div className="flex items-center gap-2 font-label-tech text-label-tech text-outline">
          <span>CONFIGURATION</span>
          <div role="group" aria-label="Aircraft configuration" className="flex rounded border border-outline-variant/40 bg-surface-container-high p-0.5">
            {(['base', 'mail'] as Configuration[]).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={configuration === option}
                onClick={() => setConfiguration(option)}
                className={`rounded px-2.5 py-1.5 font-label-tech text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${configuration === option ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'}`}
              >
                {configurations[option].name}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-space-md xl:grid-cols-[minmax(0,1.25fr)_minmax(220px,0.75fr)]">
        <WeightBalanceGraph data={data} />
        <div className="flex min-w-0 flex-col gap-space-md">
          <div className="rounded-DEFAULT bg-transparent p-space-sm md:p-space-md">
            <div className="flex items-center justify-between gap-2 font-label-tech text-label-tech">
              <span className="text-outline">FIGURES</span>
              <span className="signal-ink font-semibold" style={{ ['--signal' as string]: data.statusColor }}>{data.status}</span>
            </div>
            <div className="mt-space-sm grid grid-cols-1 gap-2">
              {data.markers.map((marker) => (
                <div key={marker.key} className="flex items-center justify-between gap-3 border-t border-outline-variant/15 pt-2 font-label-tech text-[11px]">
                  <span className="flex items-center gap-2 text-outline">
                    <span className={`inline-block h-2 w-2 ${marker.shape === 'diamond' ? 'rotate-45 rounded-[1px]' : marker.shape === 'square' ? 'rounded-[1px]' : 'rounded-full'}`} style={{ backgroundColor: marker.color }} />
                    {marker.shortLabel}
                  </span>
                  <span className={marker.outOfLimits ? 'text-error' : 'text-on-surface'}>{marker.value} kg</span>
                </div>
              ))}
            </div>
          </div>
          <SeatingChart data={data} />
        </div>
      </div>

      <CodeSnippet collapsible language="vb" code={`Dim p = balance.For(reg, configId)

Dim zfw = p.DryOperating +
    equipment + rows.Weight +
    holds.Weight
Dim tow = zfw + fuel + fluid - taxi
Dim ldw = tow - burn

Dim towCg = p.Moment(rows, holds,
    fuel - taxi, fluid) / tow
Dim emptyCg = p.Moment(
    rows, holds, fuel - taxi) / ldw

Return p.InBoth(towCg, tow) AndAlso
    p.InBoth(emptyCg, ldw)`} />
    </div>
  )
}
