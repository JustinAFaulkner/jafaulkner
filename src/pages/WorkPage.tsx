import { useEffect, useRef, useState } from 'react'
import { useLenis } from 'lenis/react'
import { Link } from 'react-router-dom'
import { CodeSnippet } from '../components/CodeSnippet'
import { EncryptionSchematic, PaymentGatewaySchematic } from '../components/SystemSchematics'
import { WeightBalanceExample } from '../components/WeightBalanceExample'
import { trackGlow } from '../lib/trackGlow'
import { heroBlueprint } from '../heroBlueprint'

interface ProjectData {
  id: string
  category: string
  accent: string
  tags: string[]
  title: string
  summary: string
  detail: string
  meta: (isOpen: boolean) => React.ReactNode
  colSpan: string
}

const nextRoutes = [
  { to: '/experience', index: '02', title: 'Work history', command: 'open /experience' },
  { to: '/stack', index: '03', title: 'Tech stack', command: 'open /stack' },
]

const projects: ProjectData[] = [
  {
    id: 'takeflite',
    category: 'MISSION-CRITICAL SOFTWARE',
    accent: 'text-secondary',
    tags: ['VB.NET', 'C#', 'SQL', 'AZURE'],
    title: 'Takeflite Aviation Platform',
    summary: 'Aviation software suite serving 60+ airlines globally. Maintained and extended the mission-critical desktop application, alongside the customer-facing IBE, supporting backend services, and internal and external APIs covering booking flows, crew management, payments, and more. Worked heavily with high-accuracy flight logic, including weight-and-balance profiles that vary by aircraft configuration, and complex airline revenue logic.',
    detail: 'Lead engineer and architect of the payment solution space (integrations across 12 global payment gateways, with more in the pipeline), and a core developer of the Takeflite desktop application and the associated enterprise .NET backend that supports it. Extended the weight-and-balance calculator so each cabin configuration can carry its own seat-row arms, hold stations, operating weights, and CG envelope. Integrated AI-assisted development into engineering workflows, reviewing and refining AI-generated implementations to accelerate feature delivery and defect resolution while maintaining code quality.',
    colSpan: 'lg:col-span-7',
    meta: () => <WeightBalanceExample />,
  },
  {
    id: 'payments',
    category: 'FINANCIAL INFRASTRUCTURE',
    accent: 'text-secondary',
    tags: ['C#', 'PAYMENTS', 'PCI-DSS', 'TOKENEX'],
    title: 'Global Payment Gateway Engine',
    summary: 'Architected and standardized unified payment integration flows across 12 global payment gateway providers, including eight built from scratch. Covers card-present, e-commerce, refunds, and more, handling thousands of weekly transactions.',
    detail: 'Each operation resolves the airline\'s selected gateway, records the transaction, and ignores a repeat callback once that transaction is already settled. The driver standard abstracts gateway-specific protocols behind one interface. Each integration handles card-not-present sales and partial or full refunds, with card-present flows and hosted pages or iframes on the gateways that support them. Per-gateway or TokenEx encryption keeps raw PAN data off the service for API payments.',
    colSpan: 'lg:col-span-5',
    meta: (isOpen) => (
      <div className="flex flex-col gap-space-md min-w-0">
        <PaymentGatewaySchematic active={isOpen} />
        <CodeSnippet collapsible language="csharp" code={`var gateway =
    await drivers.Resolve(tenant);

await ledger.Begin(
    gateway.Name, sale);

if (await ledger.IsSettled(id))
    return await ledger.Get(id);

var result = sale.Hosted
    ? await gateway.HostedSale(sale)
    : await gateway.Sale(sale);

await ledger.Commit(result);
return result;`} />
      </div>
    ),
  },
  {
    id: 'encryption',
    category: 'CLIENT-SIDE SECURITY',
    accent: 'text-secondary',
    tags: ['LIQUID', 'JAVASCRIPT', 'CRYPTOGRAPHY', 'PCI'],
    title: 'Client-Side Encryption Library',
    summary: 'Orchestrated an in-house JavaScript library for client-side encryption of sensitive payment data utilized across third-party travel partners and web booking portals to ensure PCI-conscious payment flows.',
    detail: 'Booking pages utilize a single unified script, rendered in Liquid, that dynamically serves a tenant-resolved encryption script. This script (TokenEx or gateway-specific encryption script) seals card details in the browser before the reservation is submitted. Integrators get an opaque token, so the card number stays off the server-to-server request entirely.',
    colSpan: 'lg:col-span-6',
    meta: () => (
      <div className="flex flex-col gap-space-md min-w-0">
        <EncryptionSchematic />
        <CodeSnippet collapsible language="liquid" code={`{% assign lib = airline.card_lib %}

<script src="{{ lib }}"></script>
<script>
async function seal(fields) {
  var blob =
    await pageSeal(fields);
  return {
    who: "{{ airline.name }}",
    value: blob
  };
}
</script>`} />
      </div>
    ),
  },
  {
    id: 'alaska',
    category: 'FLIGHT OPERATIONS',
    accent: 'text-secondary',
    tags: ['AVIATION', 'OPERATIONS', 'LOGISTICS'],
    title: 'Alaska Tourism & Flight Ops Tooling',
    summary: 'Pioneered specialized aviation and logistics workflows at Northern Alaska Tour Company. Grounded in hands-on flight ops experience before implementing Takeflite system features directly from operational insight.',
    detail: 'Twelve years with varying roles. The work moved from daily operations on the ramp in Fairbanks to reservations leadership, then to remote project work: system setup, internal tools, and whatever the operation needed next. That ground-level experience shaped every feature I later built into Takeflite - the logic, workflows, and tools all trace back to real operational knowledge.',
    colSpan: 'lg:col-span-6',
    meta: () => (
      <div>
        <div className="flex flex-wrap items-center justify-between gap-x-space-sm gap-y-1 font-label-tech text-label-tech mb-3">
          <span className="text-outline">OPERATIONAL DISPATCH SYNC</span>
          <span className="text-tertiary">FLIGHT-LINE VERIFIED</span>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 bg-surface-container-low p-space-sm rounded">
          <div className="flex items-center gap-space-xs min-w-0">
            <span className="material-symbols-outlined text-primary text-[18px]">flight_takeoff</span>
            <span className="font-label-tech text-label-tech text-on-surface">FLIGHT OPS & MANIFEST</span>
          </div>
          <div className="sm:flex-1 flex items-center justify-center px-2">
            <div className="w-full h-0.5 bg-gradient-to-r from-primary via-tertiary to-secondary relative">
              <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-secondary"></div>
            </div>
          </div>
          <div className="flex items-center gap-space-xs min-w-0">
            <span className="material-symbols-outlined text-secondary text-[18px]">terminal</span>
            <span className="font-label-tech text-label-tech text-on-surface">TAKEFLITE CORE ENGINE</span>
          </div>
        </div>
        <div className="flex flex-wrap justify-between gap-x-space-sm gap-y-1 items-center text-outline font-label-tech text-label-tech mt-2">
          <span>ORIGIN: NORTHERN ALASKA TOURS</span>
          <span>DISPATCH: TOUR SYSTEMS</span>
        </div>
      </div>
    ),
  },
]

function headerOffset() {
  const header = document.querySelector('header')
  return (header?.getBoundingClientRect().height ?? 0) + 12
}

export function WorkPage() {
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const cardRefs = useRef(new Map<string, HTMLElement>())
  const collapseAbove = useRef(0)
  const lenis = useLenis()

  function toggleProject(id: string) {
    collapseAbove.current = 0
    if (expandedId && expandedId !== id) {
      const closing = cardRefs.current.get(expandedId)
      const opening = cardRefs.current.get(id)
      const body = closing?.querySelector<HTMLElement>('[data-artifact-body]')
      if (closing && opening && body && closing.offsetTop < opening.offsetTop) {
        collapseAbove.current = body.getBoundingClientRect().height
      }
    }
    setExpandedId((prev) => (prev === id ? null : id))
  }

  useEffect(() => {
    if (!expandedId) return
    const card = cardRefs.current.get(expandedId)
    if (!card) return

    const align = (anticipate: boolean, duration: number) => {
      const current = lenis?.scroll ?? window.scrollY
      const adjustment = anticipate ? collapseAbove.current : 0
      const top = Math.max(0, card.getBoundingClientRect().top + current - headerOffset() - adjustment)
      if (lenis) {
        lenis.resize()
        lenis.scrollTo(top, { duration, force: true })
      } else {
        window.scrollTo({ top, behavior: 'smooth' })
      }
    }

    align(true, 0.7)
    const timer = window.setTimeout(() => {
      if (Math.abs(card.getBoundingClientRect().top - headerOffset()) > 36) align(false, 0.45)
    }, 340)
    return () => window.clearTimeout(timer)
  }, [expandedId, lenis])

  return (
    <div className="flex flex-col w-full">
      {/* Subtle Ambient Glow Backdrop Container */}
      <div className="relative w-full overflow-hidden">
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[800px] h-[450px] bg-gradient-to-b from-primary/10 via-secondary/5 to-transparent blur-3xl rounded-full pointer-events-none -z-10"></div>
        <div className="absolute top-[35rem] -left-48 w-[500px] h-[500px] bg-tertiary/5 blur-3xl rounded-full pointer-events-none -z-10"></div>

        {/* Hero Section */}
        <section className="hero w-full pt-12 pb-16 relative isolate">
          <picture className="contents">
            <source type="image/avif" srcSet={heroBlueprint.avif} sizes={heroBlueprint.sizes} />
            <source type="image/webp" srcSet={heroBlueprint.webp} sizes={heroBlueprint.sizes} />
            <img src={heroBlueprint.src} alt="" aria-hidden="true" width={heroBlueprint.width} height={heroBlueprint.height} fetchPriority="high" className="hero-blueprint absolute inset-y-0 right-0 -z-10 pointer-events-none select-none" />
          </picture>
          <div className="max-w-[1280px] mx-auto px-margin-mobile md:px-margin flex flex-col justify-start relative">
            <header className="flex flex-col items-start gap-space-sm max-w-5xl mb-space-xl">
              <h1 className="font-display-hero text-headline-lg-mobile md:text-display-hero text-on-surface tracking-tight mt-space-xs">
                Engineering <span className="bg-gradient-to-r from-primary via-secondary to-tertiary-fixed text-transparent bg-clip-text">business-critical systems</span> with operational precision
              </h1>
            </header>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter mb-space-l items-start">
              <div className="lg:col-span-10">
                <p className="font-body-lg text-body-lg text-on-surface-variant leading-relaxed">
                  Software Engineer of 5+ years specializing in business-critical applications, backend services, complex systems integration, and payment infrastructure. Core engineer on the Takeflite aviation platform powering 60+ airlines worldwide.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Ticker Bar */}
        <section className="w-full bg-surface-container-lowest/90 py-space-sm overflow-hidden backdrop-blur-md">
          <div className="max-w-[1280px] mx-auto px-margin-mobile md:px-margin flex items-center gap-gutter min-w-0 text-on-surface-variant font-label-tech text-label-tech">
            <div className="flex flex-1 flex-wrap items-center justify-center gap-x-space-md gap-y-2 py-1 min-w-0 md:flex-nowrap md:overflow-x-auto no-scrollbar">
              <div className="flex items-center gap-space-xs md:shrink-0 md:whitespace-nowrap">
                <span className="text-outline">LOCATION:</span>
                <span className="text-on-surface font-semibold">Johnson City, TN</span>
              </div>
              <span className="text-outline-variant font-normal">•</span>
              <div className="flex items-center gap-space-xs md:shrink-0 md:whitespace-nowrap">
                <span className="text-outline">STACK SPECIALTY:</span>
                <span className="text-primary-fixed-dim font-semibold">C# • .NET • SQL • Payments</span>
              </div>
            </div>
          </div>
        </section>

        {/* Portrait & Essay Section */}
        <section id="about-profile" className="max-w-[1280px] mx-auto px-margin-mobile md:px-margin pt-20 pb-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter items-stretch">
            {/* Portrait Column */}
            <div className="lg:col-span-4 relative group">
              <div className="project-glow relative overflow-hidden rounded-lg bg-surface-container-low shadow-2xl" onMouseMove={trackGlow}>
                <div className="relative aspect-square lg:aspect-[4/5]">
                  <picture className="absolute inset-0">
                    <source type="image/avif" srcSet="/images/justin-faulkner-362.avif 362w, /images/justin-faulkner-724.avif 724w, /images/justin-faulkner-819.avif 819w" sizes="(min-width: 1024px) 362px, 92vw" />
                    <source type="image/webp" srcSet="/images/justin-faulkner-362.webp 362w, /images/justin-faulkner-724.webp 724w, /images/justin-faulkner-819.webp 819w" sizes="(min-width: 1024px) 362px, 92vw" />
                    <img src="/images/justin-faulkner-724.webp" alt="Justin Faulkner" width={819} height={1024} decoding="async" className="h-full w-full object-cover object-[center_18%]" />
                  </picture>
                  <div className="portrait-scrim pointer-events-none absolute inset-0"></div>
                </div>
              </div>
            </div>

            {/* Narrative Bio Card */}
            <div className="project-glow lg:col-span-8 bg-surface-container-low rounded-lg p-space-lg md:p-space-xl flex flex-col justify-between shadow-xl relative overflow-hidden" onMouseMove={trackGlow}>
              <div className="space-y-space-md relative z-10">
                <div className="flex flex-wrap items-center justify-between gap-x-space-sm gap-y-1">
                  <span className="font-label-tech text-label-tech text-tertiary uppercase tracking-widest">Career &amp; Engineering Trajectory</span>
                </div>
                <p className="font-body-lg text-body-lg text-on-surface leading-relaxed">My career in technology took flight in Alaska's demanding aviation tourism sector. Managing ground flight operations and interfacing with frontline dispatch instilled an unwavering appreciation for high-stakes precision, zero-downtime reliability, and direct empathy for end users whose livelihoods hinge on dependable software.</p>
                <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">I leveraged that domain depth into technical problem solving at Takeflite Solutions, advancing quickly from frontline technical support into core software engineering. There, I designed, patched, and modernized enterprise passenger service systems (PSS) trusted by more than 60 regional airlines and charter operators around the world, handling complex schedules, revenue accounting, and mission-critical processes.</p>
                <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">I then supported Takeflite through its acquisition by Portside, continuing the enterprise .NET backends and the payment integrations already underway. Building resilient payment routing, nuanced transaction handling, and hardened API pipelines taught me that behind every successful platform is disciplined operational execution and rigorous attention to edge cases.</p>
              </div>
            </div>
          </div>
        </section>

        {/* System Properties Panel (Windows-style) */}
        <section className="max-w-[1280px] mx-auto px-margin-mobile md:px-margin pb-12 w-full" id="system-properties">
          <div className="project-glow min-w-0 bg-surface-container-low rounded-lg shadow-2xl relative overflow-hidden" onMouseMove={trackGlow}>
            <div className="absolute top-0 right-0 w-96 h-96 bg-primary/5 blur-3xl pointer-events-none rounded-full"></div>
            {/* Title bar */}
            <div className="flex items-center justify-between gap-2 px-space-md py-2.5 bg-surface-container-highest/40 border-b border-outline-variant/20 relative z-10">
              <div className="flex items-center gap-2 min-w-0">
                <span className="material-symbols-outlined text-primary text-[18px]">settings</span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <span className="w-4 h-4 rounded-sm bg-surface-container-high flex items-center justify-center text-outline text-[10px] font-bold">_</span>
                <span className="w-4 h-4 rounded-sm bg-surface-container-high flex items-center justify-center text-outline text-[10px] font-bold">[]</span>
                <span className="w-4 h-4 rounded-sm bg-error/60 flex items-center justify-center text-on-surface text-[10px] font-bold">X</span>
              </div>
            </div>

            {/* Body */}
            <div className="p-space-lg flex flex-col gap-space-lg relative z-10">
              {/* Header row */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-space-sm">
                <div className="w-16 h-16 shrink-0 rounded-lg bg-gradient-to-br from-primary/20 to-tertiary/20 flex items-center justify-center border border-outline-variant/20">
                  <span className="material-symbols-outlined text-primary text-[32px]">person</span>
                </div>
                <div className="min-w-0">
                  <div className="font-headline-md text-headline-md text-on-surface font-bold">Justin Faulkner</div>
                  <div className="font-label-tech text-label-tech text-on-surface-variant">Software Engineer | .NET, Payments &amp; Systems</div>
                </div>
              </div>

              {/* Properties grid */}
              <div className="bg-surface-container-lowest rounded-DEFAULT p-space-md border border-outline-variant/10">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-space-lg gap-y-space-sm">
                  <div className="flex flex-col gap-0.5">
                    <span className="font-label-tech text-label-tech text-outline uppercase tracking-wide">Base</span>
                    <span className="font-body-sm text-body-sm text-tertiary font-medium">Johnson City, TN</span>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <span className="font-label-tech text-label-tech text-outline uppercase tracking-wide">Experience</span>
                    <span className="font-body-sm text-body-sm text-on-surface font-medium">5+ Years (Takeflite / Portside)</span>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <span className="font-label-tech text-label-tech text-outline uppercase tracking-wide">Education</span>
                    <span className="font-body-sm text-body-sm text-on-surface font-medium">Univ. of Alaska Fairbanks — CS Coursework</span>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <span className="font-label-tech text-label-tech text-outline uppercase tracking-wide">Focus</span>
                    <span className="font-body-sm text-body-sm text-tertiary-fixed font-medium">Aviation Platforms, Enterprise Payments &amp; APIs</span>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <span className="font-label-tech text-label-tech text-outline uppercase tracking-wide">Languages</span>
                    <span className="font-body-sm text-body-sm text-primary font-medium">VB.NET, C#, SQL, JavaScript, Liquid</span>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <span className="font-label-tech text-label-tech text-outline uppercase tracking-wide">IDE / Tooling</span>
                    <span className="font-body-sm text-body-sm text-secondary font-medium">Visual Studio, Rider, VS Code, Copilot, Cursor</span>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <span className="font-label-tech text-label-tech text-outline uppercase tracking-wide">Platforms</span>
                    <span className="font-body-sm text-body-sm text-on-surface font-medium">Windows / Azure / Cloudflare</span>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <span className="font-label-tech text-label-tech text-outline uppercase tracking-wide">Status</span>
                    <span className="flex items-center gap-1.5 font-body-sm text-body-sm text-tertiary font-medium">
                      <span className="w-1.5 h-1.5 rounded-full bg-tertiary animate-pulse"></span>
                      Open to Contact
                    </span>
                  </div>
                </div>
              </div>

            </div>
          </div>
        </section>

        {/* Section Header for Featured Artifacts */}
        <div className="max-w-[1280px] mx-auto px-margin-mobile md:px-margin pt-12 pb-12 flex flex-col md:flex-row md:items-end justify-between gap-gutter" id="featured-work">
          <div>
            <div className="flex items-center gap-space-xs mb-space-xs">
              <span className="text-outline-variant">—</span>
              <span className="font-label-tech text-label-tech text-on-surface-variant">Engineering Snapshot</span>
              <span className="text-outline-variant">—</span>
            </div>
            <h2 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg text-on-surface">Selected Systems &amp; Artifacts</h2>
          </div>
        </div>

        {/* Interactive Featured Work Grid */}
        <section className="max-w-[1280px] mx-auto px-margin-mobile md:px-margin pb-8 flex flex-col gap-gutter">
          {projects.map((project) => {
            const isOpen = expandedId === project.id
            return (
              <article
                key={project.id}
                ref={(node) => {
                  if (node) cardRefs.current.set(project.id, node)
                  else cardRefs.current.delete(project.id)
                }}
                className={`artifact-card project-glow ${project.colSpan} w-full cursor-pointer bg-surface-container rounded-lg shadow-xl min-w-0 flex flex-col group hover:bg-surface-container-high transition-all duration-300 overflow-hidden`}
                onMouseMove={trackGlow}
                onClick={(event) => {
                  if ((event.target as HTMLElement).closest('[data-artifact-panel]')) return
                  toggleProject(project.id)
                }}
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  className="relative z-10 w-full text-left p-space-md md:p-space-lg flex flex-col gap-space-md"
                >
                  <div className="flex items-start gap-space-sm md:flex-row md:justify-between">
                    <h3 className="artifact-title font-headline-md text-headline-md text-on-surface transition-colors">{project.title}</h3>
                    <div className="flex items-start gap-space-sm">
                      <div className="flex flex-wrap items-center gap-space-xs">
                        <span className={`font-label-tech text-label-tech ${project.accent} bg-surface-container-lowest px-space-sm py-1 rounded-full`}>{project.category}</span>
                        {project.tags.map((t) => (
                          <span key={t} className="font-label-tech text-label-tech text-outline bg-surface-container-lowest px-2 py-0.5 rounded">{t}</span>
                        ))}
                      </div>
                      <span className={`flex material-symbols-outlined text-on-surface-variant text-[24px] shrink-0 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`}>expand_more</span>
                    </div>
                  </div>
                  <p className="font-body-md text-body-md text-on-surface-variant">{project.summary}</p>
                </button>

                {/* Expandable Detail Section */}
                <div data-artifact-body className={`relative z-10 grid transition-all duration-300 ease-in-out ${isOpen ? 'is-open grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
                  <div className="overflow-hidden">
                    <div className="px-space-md md:px-space-lg pb-space-md md:pb-space-lg flex flex-col gap-space-lg">
                      <div className="border-t border-outline-variant/20 pt-space-md">
                        <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">{project.detail}</p>
                      </div>
                      <div
                        data-artifact-panel
                        onClick={(event) => event.stopPropagation()}
                        className={`artifact-panel system-card-surface w-full cursor-auto overflow-hidden rounded-lg bg-surface-container-lowest p-space-md ${project.id === 'payments' || project.id === 'encryption' || project.id === 'takeflite' ? '' : 'system-card-surface--plain'}`}
                      >
                        <div className="relative z-10 flex flex-wrap items-center justify-between gap-x-space-sm gap-y-1 pb-space-sm mb-space-sm text-outline font-label-tech text-label-tech">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="w-2.5 h-2.5 rounded-full bg-error/70"></span>
                            <span className="w-2.5 h-2.5 rounded-full bg-secondary-fixed/50"></span>
                            <span className="w-2.5 h-2.5 rounded-full bg-tertiary/70"></span>
                            <span className="ml-2 text-on-surface-variant truncate">{project.title}</span>
                          </div>
                          <span className={project.accent}>{project.category}</span>
                        </div>
                        <div className="relative z-10">{project.meta(isOpen)}</div>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            )
          })}
        </section>

        <section aria-label="Continue" className="max-w-[1280px] mx-auto px-margin-mobile md:px-margin pt-2 pb-16">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {nextRoutes.map((route) => (
              <Link
                key={route.to}
                to={route.to}
                className="project-glow group flex min-w-0 items-center gap-3 overflow-hidden rounded-lg bg-surface-container-low px-4 py-3 transition-colors hover:bg-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                onMouseMove={trackGlow}
              >
                <span className="relative z-10 font-label-tech text-label-tech text-primary">{route.index}</span>
                <span className="relative z-10 min-w-0 truncate font-headline-sm text-body-sm text-on-surface">{route.title}</span>
                <span className="relative z-10 ml-auto flex shrink-0 items-center gap-3">
                  <span className="hidden font-label-tech text-label-tech text-outline min-[960px]:inline">{route.command}</span>
                  <span className="material-symbols-outlined text-[18px] text-primary transition-transform duration-300 group-hover:translate-x-1">arrow_forward</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
