import { useEffect, useState } from 'react'
import { GatewayWheel, wheelGateways } from './GatewayWheel'

const draw = {
  pathLength: 1,
} as const

function SchematicFrame({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <figure className="schematic" aria-label={label}>
      <svg viewBox="0 0 640 300" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {children}
      </svg>
    </figure>
  )
}

const FLOW_START_DELAY = 2800
const TYPE_STEP_MS = 110

const flowSteps = ['idle', 'requestSheen', 'requestDot', 'typing', 'routingSheen', 'tenantDot', 'gatewayHit', 'rest'] as const
type FlowStep = (typeof flowSteps)[number]

const stepTimeline: { step: FlowStep; at: number }[] = [
  { step: 'requestSheen', at: 0 },
  { step: 'requestDot', at: 900 },
  { step: 'typing', at: 3300 },
  { step: 'routingSheen', at: 4300 },
  { step: 'tenantDot', at: 4600 },
  { step: 'gatewayHit', at: 7000 },
  { step: 'rest', at: 8400 },
]
const CYCLE_MS = 10400

const tenants = [
  { label: 'TENANT A', color: '#149bfe', gateway: 'ECRYPT' },
  { label: 'TENANT B', color: '#ee4b2b', gateway: 'WINDCAVE' },
] as const

type FlowState = { step: FlowStep; cycle: number; typed: number }

const idleFlow: FlowState = { step: 'idle', cycle: 0, typed: 0 }

function usePaymentFlow(active: boolean) {
  const [flow, setFlow] = useState<FlowState>(idleFlow)

  useEffect(() => {
    setFlow(idleFlow)
    if (!active || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const timers: number[] = []
    const at = (ms: number, run: () => void) => timers.push(window.setTimeout(run, ms))

    const scheduleCycle = (cycle: number, offset: number) => {
      at(offset, () => setFlow({ step: 'requestSheen', cycle, typed: 0 }))
      stepTimeline.slice(1).forEach(({ step, at: time }) => {
        at(offset + time, () => setFlow((current) => ({ ...current, step })))
      })
      const typingStart = stepTimeline.find(({ step }) => step === 'typing')!.at
      const length = tenants[cycle % tenants.length].label.length
      for (let typed = 1; typed <= length; typed += 1) {
        at(offset + typingStart + typed * TYPE_STEP_MS, () => setFlow((current) => ({ ...current, typed })))
      }
      at(offset + CYCLE_MS, () => scheduleCycle(cycle + 1, 0))
    }

    scheduleCycle(0, FLOW_START_DELAY)
    return () => timers.forEach((timer) => window.clearTimeout(timer))
  }, [active])

  return flow
}

function stepBetween(step: FlowStep, from: FlowStep, to: FlowStep) {
  const index = flowSteps.indexOf(step)
  return index >= flowSteps.indexOf(from) && index <= flowSteps.indexOf(to)
}

export function PaymentGatewaySchematic({ active }: { active: boolean }) {
  const flow = usePaymentFlow(active)
  const tenant = tenants[flow.cycle % tenants.length]
  const tenantText = tenant.label.slice(0, flow.typed)
  const tenantResolved = flow.typed === tenant.label.length
  const focusIndex = stepBetween(flow.step, 'routingSheen', 'gatewayHit') ? wheelGateways.indexOf(tenant.gateway) : null

  return (
    <SchematicFrame label="A sale resolves the airline gateway onto one driver interface. TokenEx keeps the card number off the service.">
      <defs>
        <linearGradient id="gateway-sheen-violet" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="var(--schematic-sheen)" stopOpacity="0" />
          <stop offset="0.5" stopColor="var(--schematic-sheen)" stopOpacity="0.55" />
          <stop offset="1" stopColor="var(--schematic-sheen)" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="gateway-sheen-white" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="var(--schematic-sheen-hot)" stopOpacity="0" />
          <stop offset="0.5" stopColor="var(--schematic-sheen-hot)" stopOpacity="0.5" />
          <stop offset="1" stopColor="var(--schematic-sheen-hot)" stopOpacity="0" />
        </linearGradient>
        <clipPath id="gateway-request-clip">
          <rect x="44" y="96" width="120" height="96" rx="12" />
        </clipPath>
        <clipPath id="gateway-routing-clip">
          <rect x="242" y="96" width="140" height="96" rx="14" />
        </clipPath>
      </defs>
      <path className="schematic-guide schematic-fade" d="M20 146H620" strokeWidth="0.6" strokeDasharray="12 3 2 3" style={{ ['--o' as string]: 0.5, ['--d' as string]: '0.05s' }} />
      <path className="schematic-guide schematic-fade" d="M104 24V248" strokeWidth="0.6" strokeDasharray="12 3 2 3" style={{ ['--o' as string]: 0.4, ['--d' as string]: '0.1s' }} />
      <path className="schematic-guide schematic-fade" d="M312 24V248" strokeWidth="0.6" strokeDasharray="12 3 2 3" style={{ ['--o' as string]: 0.4, ['--d' as string]: '0.12s' }} />
      <path className="schematic-guide schematic-fade" d="M520 24V248" strokeWidth="0.6" strokeDasharray="12 3 2 3" style={{ ['--o' as string]: 0.4, ['--d' as string]: '0.14s' }} />

      <path className="schematic-guide schematic-fade" d="M44 36V20" strokeWidth="0.8" style={{ ['--d' as string]: '0.2s' }} />
      <path className="schematic-guide schematic-fade" d="M164 36V20" strokeWidth="0.8" style={{ ['--d' as string]: '0.2s' }} />
      <path className="schematic-guide schematic-fade" d="M44 28H164" strokeWidth="0.8" style={{ ['--d' as string]: '0.28s' }} />
      <text className="schematic-label schematic-label-sm schematic-fade" x="104" y="18" textAnchor="middle" style={{ ['--d' as string]: '0.4s' }}>
        REQUEST
      </text>

      <g className="schematic-violet">
        <rect className="schematic-halo schematic-draw" x="44" y="96" width="120" height="96" rx="12" strokeWidth="5" style={{ ['--t' as string]: '0.9s', ['--d' as string]: '0.15s' }} {...draw} />
        <rect className="schematic-draw" x="44" y="96" width="120" height="96" rx="12" strokeWidth="2" style={{ ['--t' as string]: '0.9s', ['--d' as string]: '0.15s' }} {...draw} />
        <rect className="schematic-draw" x="58" y="112" width="26" height="18" rx="3" strokeWidth="1.4" style={{ ['--t' as string]: '0.4s', ['--d' as string]: '0.5s' }} {...draw} />
        <path className="schematic-draw" d="M58 152h88M58 164h56" strokeWidth="1.4" style={{ ['--t' as string]: '0.4s', ['--d' as string]: '0.6s' }} {...draw} />
      </g>
      {stepBetween(flow.step, 'requestSheen', 'requestDot') && (
        <g key={`request-sheen-${flow.cycle}`} clipPath="url(#gateway-request-clip)">
          <rect className="schematic-sheen schematic-sheen-request" x="-16" y="90" width="60" height="108" fill="url(#gateway-sheen-violet)" stroke="none" />
        </g>
      )}
      <text className="schematic-label schematic-caption schematic-fade" x="104" y="238" textAnchor="middle" style={{ ['--d' as string]: '0.7s' }}>
        SALE · REFUND
      </text>
      
      <path className="schematic-draw schematic-paper" d="M164 144h78" strokeWidth="1.4" opacity="0.38" style={{ ['--t' as string]: '0.4s', ['--d' as string]: '0.65s' }} {...draw} />
      {flow.step === 'requestDot' && (
        <circle key={`request-dot-${flow.cycle}`} className="schematic-route-pulse schematic-flow-dot schematic-flow-dot-request" cx="0" cy="0" r="3.5" />
      )}

      <path className="schematic-guide schematic-fade" d="M242 36V20" strokeWidth="0.8" style={{ ['--d' as string]: '0.35s' }} />
      <path className="schematic-guide schematic-fade" d="M382 36V20" strokeWidth="0.8" style={{ ['--d' as string]: '0.35s' }} />
      <path className="schematic-guide schematic-fade" d="M242 28H382" strokeWidth="0.8" style={{ ['--d' as string]: '0.42s' }} />
      <text className="schematic-label schematic-label-sm schematic-fade" x="312" y="18" textAnchor="middle" style={{ ['--d' as string]: '0.5s' }}>
        ROUTING
      </text>

      <rect className={`schematic-routing-glow ${stepBetween(flow.step, 'typing', 'gatewayHit') ? 'is-active' : ''}`} x="242" y="96" width="140" height="96" rx="14" strokeWidth="6" />
      <g className="schematic-paper">
        <rect className="schematic-halo schematic-draw" x="242" y="96" width="140" height="96" rx="14" strokeWidth="5" style={{ ['--t' as string]: '1s', ['--d' as string]: '0.75s' }} {...draw} />
        <rect className="schematic-draw" x="242" y="96" width="140" height="96" rx="14" strokeWidth="2" style={{ ['--t' as string]: '1s', ['--d' as string]: '0.75s' }} {...draw} />
        <rect className="schematic-draw" x="252" y="106" width="120" height="76" rx="8" strokeWidth="0.75" style={{ ['--t' as string]: '0.8s', ['--d' as string]: '0.95s' }} {...draw} />
      </g>
      <text className="schematic-label schematic-interface-label schematic-fade" x="312" y="138" textAnchor="middle" fontSize="10" letterSpacing="1.2" style={{ ['--d' as string]: '1.15s' }}>
        ONE INTERFACE
      </text>
      <text className={`schematic-label schematic-label-sm schematic-tenant-text ${tenantResolved ? 'is-resolved' : 'is-pending'}`} x="283.5" y="160" textAnchor="start" style={tenantResolved ? { ['--tenant' as string]: tenant.color } : undefined}>
        {tenantText}
      </text>
      {stepBetween(flow.step, 'routingSheen', 'tenantDot') && (
        <g key={`routing-sheen-${flow.cycle}`} clipPath="url(#gateway-routing-clip)">
          <rect className="schematic-sheen schematic-sheen-routing" x="182" y="90" width="60" height="108" fill="url(#gateway-sheen-white)" stroke="none" />
        </g>
      )}
      <text className="schematic-label schematic-caption schematic-fade" x="312" y="238" textAnchor="middle" style={{ ['--d' as string]: '1.05s' }}>
        TENANT RESOLUTION
      </text>

      <path className="schematic-draw schematic-lilac schematic-route" d="M382 144h88" strokeWidth="1.25" style={{ ['--t' as string]: '0.45s', ['--d' as string]: '1.2s' }} {...draw} />
      {flow.step === 'tenantDot' && (
        <circle key={`tenant-dot-${flow.cycle}`} className="schematic-route-pulse schematic-flow-dot schematic-flow-dot-tenant" cx="0" cy="0" r="3.5" style={{ fill: tenant.color, color: tenant.color }} />
      )}

      <path className="schematic-guide schematic-fade" d="M470 36V20" strokeWidth="0.8" style={{ ['--d' as string]: '0.35s' }} />
      <path className="schematic-guide schematic-fade" d="M610 36V20" strokeWidth="0.8" style={{ ['--d' as string]: '0.35s' }} />
      <path className="schematic-guide schematic-fade" d="M470 28H610" strokeWidth="0.8" style={{ ['--d' as string]: '0.42s' }} />
      <text className="schematic-label schematic-label-sm schematic-fade" x="540" y="18" textAnchor="middle" style={{ ['--d' as string]: '0.5s' }}>
        DESTINATION
      </text>

      <GatewayWheel running={flow.step !== 'idle'} focusIndex={focusIndex} focusColor={tenant.color} hit={flow.step === 'gatewayHit'} />
      <text className="schematic-label schematic-caption schematic-fade" x="540" y="238" textAnchor="middle" style={{ ['--d' as string]: '1.7s' }}>
        PAYMENT GATEWAY
      </text>

      <rect className="schematic-guide schematic-fade" x="44" y="256" width="552" height="28" rx="6" strokeWidth="0.8" strokeDasharray="3 3" style={{ ['--o' as string]: 0.85, ['--d' as string]: '1.75s' }} />
      <text className="schematic-label schematic-label-sm schematic-fade" x="320" y="274" textAnchor="middle" style={{ ['--d' as string]: '1.95s' }}>
        TOKENEX · PAN NEVER STORED
      </text>
    </SchematicFrame>
  )
}

export function EncryptionSchematic() {
  return (
    <SchematicFrame label="Card fields are sealed in the browser. The gateway picks a TokenEx or Verifone route, and the page receives an opaque token.">
      <path className="schematic-guide schematic-fade" d="M20 140H620" strokeWidth="0.6" strokeDasharray="12 3 2 3" style={{ ['--o' as string]: 0.5, ['--d' as string]: '0.05s' }} />
      <path className="schematic-guide schematic-fade" d="M104 24V248" strokeWidth="0.6" strokeDasharray="12 3 2 3" style={{ ['--o' as string]: 0.4, ['--d' as string]: '0.1s' }} />
      <path className="schematic-guide schematic-fade" d="M300 24V248" strokeWidth="0.6" strokeDasharray="12 3 2 3" style={{ ['--o' as string]: 0.4, ['--d' as string]: '0.12s' }} />
      <path className="schematic-guide schematic-fade" d="M524 24V248" strokeWidth="0.6" strokeDasharray="12 3 2 3" style={{ ['--o' as string]: 0.4, ['--d' as string]: '0.14s' }} />

      <circle className="schematic-guide schematic-fade" cx="104" cy="132" r="62" strokeWidth="0.7" strokeDasharray="4 4" style={{ ['--o' as string]: 0.55, ['--d' as string]: '0.25s' }} />

      <g className="schematic-violet">
        <rect className="schematic-halo schematic-draw" x="48" y="90" width="112" height="84" rx="12" strokeWidth="5" style={{ ['--t' as string]: '0.9s', ['--d' as string]: '0.2s' }} {...draw} />
        <rect className="schematic-draw" x="48" y="90" width="112" height="84" rx="12" strokeWidth="2" style={{ ['--t' as string]: '0.9s', ['--d' as string]: '0.2s' }} {...draw} />
        <path className="schematic-draw" d="M64 114h52M64 130h36M64 146h46" strokeWidth="1.4" style={{ ['--t' as string]: '0.5s', ['--d' as string]: '0.55s' }} {...draw} />
        <path className="schematic-draw" d="M128 102h14v12h-10v8" strokeWidth="1.2" style={{ ['--t' as string]: '0.4s', ['--d' as string]: '0.7s' }} {...draw} />
      </g>
      <text className="schematic-label schematic-caption schematic-fade" x="104" y="198" textAnchor="middle" style={{ ['--d' as string]: '0.75s' }}>
        FIG. A · FIELDS
      </text>
      <text className="schematic-label schematic-label-sm schematic-fade" x="104" y="216" textAnchor="middle" style={{ ['--d' as string]: '0.85s' }}>
        IN THE BROWSER
      </text>

      <path className="schematic-draw schematic-paper" d="M160 132h70" strokeWidth="1.4" style={{ ['--t' as string]: '0.35s', ['--d' as string]: '0.7s' }} {...draw} />

      <g className="schematic-paper">
        <path className="schematic-draw" d="M230 132h36l28-46h36M294 132h36M230 132h36l28 46h36" strokeWidth="1.25" style={{ ['--t' as string]: '0.7s', ['--d' as string]: '0.9s' }} {...draw} />
      </g>

      <g className="schematic-lilac">
        <rect className="schematic-draw" x="330" y="70" width="132" height="36" rx="8" strokeWidth="1.6" style={{ ['--t' as string]: '0.45s', ['--d' as string]: '1.15s' }} {...draw} />
        <rect className="schematic-draw" x="330" y="158" width="132" height="36" rx="8" strokeWidth="1.6" style={{ ['--t' as string]: '0.45s', ['--d' as string]: '1.25s' }} {...draw} />
      </g>
      <text className="schematic-label schematic-label-sm schematic-fade" x="396" y="93" textAnchor="middle" style={{ ['--d' as string]: '1.35s' }}>
        TOKENEX
      </text>
      <text className="schematic-label schematic-label-sm schematic-fade" x="396" y="181" textAnchor="middle" style={{ ['--d' as string]: '1.45s' }}>
        VERIFONE
      </text>
      <text className="schematic-label schematic-label-sm schematic-fade" x="396" y="122" textAnchor="middle" style={{ ['--d' as string]: '1.4s' }}>
        SHARED ROUTE
      </text>
      <text className="schematic-label schematic-label-sm schematic-fade" x="396" y="210" textAnchor="middle" style={{ ['--d' as string]: '1.5s' }}>
        DIRECT
      </text>
      <text className="schematic-label schematic-caption schematic-fade" x="300" y="236" textAnchor="middle" style={{ ['--d' as string]: '1.2s' }}>
        FIG. B · ROUTE
      </text>

      <path className="schematic-draw schematic-violet" d="M462 88h22l28 44M462 176h22l28-44" strokeWidth="1.25" style={{ ['--t' as string]: '0.5s', ['--d' as string]: '1.45s' }} {...draw} />

      <g className="schematic-violet">
        <path className="schematic-halo schematic-draw" d="M548 96l34 36-34 36-34-36z" strokeWidth="5" style={{ ['--t' as string]: '0.7s', ['--d' as string]: '1.55s' }} {...draw} />
        <path className="schematic-draw" d="M548 96l34 36-34 36-34-36z" strokeWidth="2" style={{ ['--t' as string]: '0.7s', ['--d' as string]: '1.55s' }} {...draw} />
        <path className="schematic-draw" d="M548 112l20 20-20 20-20-20z" strokeWidth="0.8" style={{ ['--t' as string]: '0.5s', ['--d' as string]: '1.75s' }} {...draw} />
      </g>
      <text className="schematic-label schematic-label-sm schematic-fade" x="548" y="136" textAnchor="middle" style={{ ['--d' as string]: '1.9s' }}>
        TOKEN
      </text>
      <text className="schematic-label schematic-caption schematic-fade" x="548" y="196" textAnchor="middle" style={{ ['--d' as string]: '1.85s' }}>
        FIG. C · OPAQUE
      </text>

      <rect className="schematic-guide schematic-fade" x="44" y="256" width="552" height="28" rx="6" strokeWidth="0.8" strokeDasharray="3 3" style={{ ['--o' as string]: 0.85, ['--d' as string]: '1.8s' }} />
      <text className="schematic-label schematic-label-sm schematic-fade" x="320" y="274" textAnchor="middle" style={{ ['--d' as string]: '2s' }}>
        BROWSER-BASED ENCRYPTION · OPAQUE TOKEN
      </text>
    </SchematicFrame>
  )
}
