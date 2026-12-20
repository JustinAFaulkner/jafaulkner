import { useEffect, useState } from 'react'
import { GatewayWheel, wheelGateways } from './GatewayWheel'

const draw = {
  pathLength: 1,
} as const

const SCHEMATIC_HEIGHT = 252

function SchematicFrame({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <figure className="schematic" style={{ aspectRatio: `640 / ${SCHEMATIC_HEIGHT}` }} aria-label={label}>
      <svg viewBox={`0 0 640 ${SCHEMATIC_HEIGHT}`} fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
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

const encryptSteps = ['idle', 'requestSheen', 'requestDot', 'routeHit', 'routeSheen', 'outboundDot', 'lockHit', 'rest'] as const
type EncryptStep = (typeof encryptSteps)[number]

const encryptTimeline: { step: EncryptStep; at: number }[] = [
  { step: 'requestSheen', at: 0 },
  { step: 'requestDot', at: 900 },
  { step: 'routeHit', at: 3400 },
  { step: 'routeSheen', at: 3600 },
  { step: 'outboundDot', at: 4700 },
  { step: 'lockHit', at: 7200 },
  { step: 'rest', at: 8400 },
]
const ENCRYPT_CYCLE_MS = 10200

const encryptRoutes = [
  {
    id: 'shared',
    inbound: 'M164 144H200H212L228 96H248',
    outbound: 'M376 96H420L508 144',
    clip: 'encrypt-shared-clip',
    box: { x: 248, y: 74 },
  },
  {
    id: 'gateway',
    inbound: 'M164 144H200H212L228 192H248',
    outbound: 'M376 192H420L508 144',
    clip: 'encrypt-gateway-clip',
    box: { x: 248, y: 170 },
  },
] as const

type EncryptFlow = { step: EncryptStep; cycle: number }

const idleEncrypt: EncryptFlow = { step: 'idle', cycle: 0 }

function useEncryptionFlow(active: boolean) {
  const [flow, setFlow] = useState<EncryptFlow>(idleEncrypt)

  useEffect(() => {
    setFlow(idleEncrypt)
    if (!active || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const timers: number[] = []
    const at = (ms: number, run: () => void) => timers.push(window.setTimeout(run, ms))

    const scheduleCycle = (cycle: number, offset: number) => {
      at(offset, () => setFlow({ step: 'requestSheen', cycle }))
      encryptTimeline.slice(1).forEach(({ step, at: time }) => {
        at(offset + time, () => setFlow((current) => ({ ...current, step })))
      })
      at(offset + ENCRYPT_CYCLE_MS, () => scheduleCycle(cycle + 1, 0))
    }

    scheduleCycle(0, FLOW_START_DELAY)
    return () => timers.forEach((timer) => window.clearTimeout(timer))
  }, [active])

  return flow
}

function encryptStepBetween(step: EncryptStep, from: EncryptStep, to: EncryptStep) {
  const index = encryptSteps.indexOf(step)
  return index >= encryptSteps.indexOf(from) && index <= encryptSteps.indexOf(to)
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
    </SchematicFrame>
  )
}

export function EncryptionSchematic({ active }: { active: boolean }) {
  const flow = useEncryptionFlow(active)
  const route = encryptRoutes[flow.cycle % encryptRoutes.length]
  const routeActive = encryptStepBetween(flow.step, 'routeHit', 'lockHit')
  const unlocked = flow.step !== 'idle' && flow.step !== 'lockHit' && flow.step !== 'rest'
  const lockHit = flow.step === 'lockHit'

  return (
    <SchematicFrame label="The client browser requests the script. Routing serves the matching encryption script, the page encrypts the card fields, and the payment request carries the encrypted info.">
      <defs>
        <linearGradient id="encrypt-sheen-violet" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="var(--schematic-sheen)" stopOpacity="0" />
          <stop offset="0.5" stopColor="var(--schematic-sheen)" stopOpacity="0.55" />
          <stop offset="1" stopColor="var(--schematic-sheen)" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="encrypt-sheen-white" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="var(--schematic-sheen-hot)" stopOpacity="0" />
          <stop offset="0.5" stopColor="var(--schematic-sheen-hot)" stopOpacity="0.5" />
          <stop offset="1" stopColor="var(--schematic-sheen-hot)" stopOpacity="0" />
        </linearGradient>
        <clipPath id="encrypt-request-clip">
          <rect x="44" y="96" width="120" height="96" rx="12" />
        </clipPath>
        <clipPath id="encrypt-shared-clip">
          <rect x="248" y="74" width="128" height="44" rx="8" />
        </clipPath>
        <clipPath id="encrypt-gateway-clip">
          <rect x="248" y="170" width="128" height="44" rx="8" />
        </clipPath>
      </defs>
      <path className="schematic-guide schematic-fade" d="M20 146H620" strokeWidth="0.6" strokeDasharray="12 3 2 3" style={{ ['--o' as string]: 0.5, ['--d' as string]: '0.05s' }} />
      <path className="schematic-guide schematic-fade" d="M104 24V248" strokeWidth="0.6" strokeDasharray="12 3 2 3" style={{ ['--o' as string]: 0.4, ['--d' as string]: '0.1s' }} />
      <path className="schematic-guide schematic-fade" d="M312 24V248" strokeWidth="0.6" strokeDasharray="12 3 2 3" style={{ ['--o' as string]: 0.4, ['--d' as string]: '0.12s' }} />
      <path className="schematic-guide schematic-fade" d="M540 24V248" strokeWidth="0.6" strokeDasharray="12 3 2 3" style={{ ['--o' as string]: 0.4, ['--d' as string]: '0.14s' }} />

      <path className="schematic-guide schematic-fade" d="M44 36V20" strokeWidth="0.8" style={{ ['--d' as string]: '0.2s' }} />
      <path className="schematic-guide schematic-fade" d="M164 36V20" strokeWidth="0.8" style={{ ['--d' as string]: '0.2s' }} />
      <path className="schematic-guide schematic-fade" d="M44 28H164" strokeWidth="0.8" style={{ ['--d' as string]: '0.28s' }} />
      <text className="schematic-label schematic-label-sm schematic-fade" x="104" y="18" textAnchor="middle" style={{ ['--d' as string]: '0.4s' }}>
        SCRIPT REQUEST
      </text>

      <g className="schematic-violet">
        <rect className="schematic-halo schematic-draw" x="44" y="96" width="120" height="96" rx="12" strokeWidth="5" style={{ ['--t' as string]: '0.9s', ['--d' as string]: '0.15s' }} {...draw} />
        <rect className="schematic-draw" x="44" y="96" width="120" height="96" rx="12" strokeWidth="2" style={{ ['--t' as string]: '0.9s', ['--d' as string]: '0.15s' }} {...draw} />
        <path className="schematic-draw" d="M58 122h52M58 138h36M58 154h46" strokeWidth="1.4" style={{ ['--t' as string]: '0.5s', ['--d' as string]: '0.55s' }} {...draw} />
        <path className="schematic-draw" d="M128 108h16v14h-10v8" strokeWidth="1.2" style={{ ['--t' as string]: '0.4s', ['--d' as string]: '0.7s' }} {...draw} />
      </g>
      {encryptStepBetween(flow.step, 'requestSheen', 'requestDot') && (
        <g key={`encrypt-request-sheen-${flow.cycle}`} clipPath="url(#encrypt-request-clip)">
          <rect className="schematic-sheen schematic-sheen-request" x="-16" y="90" width="60" height="108" fill="url(#encrypt-sheen-violet)" stroke="none" />
        </g>
      )}
      <text className="schematic-label schematic-caption schematic-fade" x="104" y="238" textAnchor="middle" style={{ ['--d' as string]: '0.7s' }}>
        CLIENT BROWSER
      </text>

      <path className="schematic-draw schematic-paper" d="M164 144h36" strokeWidth="1.4" opacity="0.38" style={{ ['--t' as string]: '0.4s', ['--d' as string]: '0.65s' }} {...draw} />
      {flow.step === 'requestDot' && (
        <circle
          key={`encrypt-in-${flow.cycle}`}
          className={`schematic-route-pulse schematic-flow-dot schematic-flow-dot-encrypt schematic-flow-dot-encrypt-in-${route.id}`}
          cx="0"
          cy="0"
          r="3.5"
        />
      )}

      <path className="schematic-guide schematic-fade" d="M242 36V20" strokeWidth="0.8" style={{ ['--d' as string]: '0.35s' }} />
      <path className="schematic-guide schematic-fade" d="M382 36V20" strokeWidth="0.8" style={{ ['--d' as string]: '0.35s' }} />
      <path className="schematic-guide schematic-fade" d="M242 28H382" strokeWidth="0.8" style={{ ['--d' as string]: '0.42s' }} />
      <text className="schematic-label schematic-label-sm schematic-fade" x="312" y="18" textAnchor="middle" style={{ ['--d' as string]: '0.5s' }}>
        ROUTING &amp; USE
      </text>

      <g className="schematic-paper">
        <path className="schematic-draw" d="M200 144h12l16-48h20M200 144h12l16 48h20" strokeWidth="1.25" style={{ ['--t' as string]: '0.7s', ['--d' as string]: '0.9s' }} {...draw} />
      </g>
      <rect className={`schematic-route-glow ${routeActive && route.id === 'shared' ? 'is-active' : ''}`} x="248" y="74" width="128" height="44" rx="8" strokeWidth="5" />
      <rect className={`schematic-route-glow ${routeActive && route.id === 'gateway' ? 'is-active' : ''}`} x="248" y="170" width="128" height="44" rx="8" strokeWidth="5" />
      <g className="schematic-lilac">
        <rect className="schematic-draw" x="248" y="74" width="128" height="44" rx="8" strokeWidth="1.6" style={{ ['--t' as string]: '0.45s', ['--d' as string]: '1.15s' }} {...draw} />
        <rect className="schematic-draw" x="248" y="170" width="128" height="44" rx="8" strokeWidth="1.6" style={{ ['--t' as string]: '0.45s', ['--d' as string]: '1.25s' }} {...draw} />
      </g>
      {flow.step === 'routeSheen' && (
        <g key={`encrypt-route-sheen-${flow.cycle}`} clipPath={`url(#${route.clip})`}>
          <rect
            className="schematic-sheen schematic-sheen-encrypt-route"
            x={route.box.x - 56}
            y={route.box.y - 8}
            width="52"
            height="60"
            fill="url(#encrypt-sheen-white)"
            stroke="none"
          />
        </g>
      )}
      <text className="schematic-label schematic-label-sm schematic-fade" x="312" y="92" textAnchor="middle" style={{ ['--d' as string]: '1.35s' }}>
        TOKENEX
      </text>
      <text className="schematic-label schematic-caption schematic-fade" x="312" y="108" textAnchor="middle" style={{ ['--d' as string]: '1.4s' }}>
        SHARED ROUTE
      </text>
      <text className="schematic-label schematic-label-sm schematic-fade" x="312" y="196" textAnchor="middle" style={{ ['--d' as string]: '1.45s' }}>
        GATEWAY SPECIFIC
      </text>
      <text className="schematic-label schematic-caption schematic-fade" x="312" y="238" textAnchor="middle" style={{ ['--d' as string]: '1.05s' }}>
        SERVE SCRIPT · ENCRYPT
      </text>

      <path className="schematic-draw schematic-violet" d="M376 96h44l88 48M376 192h44l88-48" strokeWidth="1.25" style={{ ['--t' as string]: '0.5s', ['--d' as string]: '1.45s' }} {...draw} />
      {flow.step === 'outboundDot' && (
        <circle
          key={`encrypt-out-${flow.cycle}`}
          className={`schematic-route-pulse schematic-flow-dot schematic-flow-dot-encrypt schematic-flow-dot-encrypt-out-${route.id}`}
          cx="0"
          cy="0"
          r="3.5"
        />
      )}

      <path className="schematic-guide schematic-fade" d="M470 36V20" strokeWidth="0.8" style={{ ['--d' as string]: '0.35s' }} />
      <path className="schematic-guide schematic-fade" d="M610 36V20" strokeWidth="0.8" style={{ ['--d' as string]: '0.35s' }} />
      <path className="schematic-guide schematic-fade" d="M470 28H610" strokeWidth="0.8" style={{ ['--d' as string]: '0.42s' }} />
      <text className="schematic-label schematic-label-sm schematic-fade" x="540" y="18" textAnchor="middle" style={{ ['--d' as string]: '0.5s' }}>
        ENCRYPTED INFO
      </text>

      <g className={`schematic-violet schematic-lock ${unlocked ? 'is-unlocked' : 'is-locked'} ${lockHit ? 'is-hit' : ''}`}>
        <g className="schematic-lock-shackle">
          <path className="schematic-halo schematic-draw" d="M522 122V104a18 18 0 0 1 36 0v36" strokeWidth="5" style={{ ['--t' as string]: '0.45s', ['--d' as string]: '1.7s' }} {...draw} />
          <path className="schematic-draw" d="M522 122V104a18 18 0 0 1 36 0v36" strokeWidth="2.2" style={{ ['--t' as string]: '0.45s', ['--d' as string]: '1.7s' }} {...draw} />
        </g>
        <rect className="schematic-lock-body schematic-fade" x="508" y="122" width="64" height="46" rx="5" style={{ ['--d' as string]: '1.55s' }} />
        <rect className="schematic-halo schematic-draw" x="508" y="122" width="64" height="46" rx="5" strokeWidth="5" style={{ ['--t' as string]: '0.55s', ['--d' as string]: '1.55s' }} {...draw} />
        <rect className="schematic-draw" x="508" y="122" width="64" height="46" rx="5" strokeWidth="2" style={{ ['--t' as string]: '0.55s', ['--d' as string]: '1.55s' }} {...draw} />
        <circle className="schematic-draw" cx="540" cy="141" r="3.6" strokeWidth="1.5" style={{ ['--t' as string]: '0.3s', ['--d' as string]: '1.85s' }} {...draw} />
        <path className="schematic-draw" d="M540 144.5v9" strokeWidth="1.5" style={{ ['--t' as string]: '0.25s', ['--d' as string]: '1.95s' }} {...draw} />
      </g>
      <text className="schematic-label schematic-caption schematic-fade" x="540" y="238" textAnchor="middle" style={{ ['--d' as string]: '1.85s' }}>
        SENT WITH PAYMENT
      </text>
    </SchematicFrame>
  )
}
