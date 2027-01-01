import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useLenis } from 'lenis/react'
import { trackGlow } from '../lib/trackGlow'

const sections = [
  { id: 'pikas', index: '01', name: 'Pikas.info', role: 'Creator & maintainer' },
  { id: 'ffr', index: '02', name: 'FFR Perfect Project', role: 'Site & project' },
  { id: 'clients', index: '03', name: 'Client redesigns', role: 'Cape Canaveral' },
] as const

type SectionId = (typeof sections)[number]['id']

const catalogRows = [
  { label: 'Browse', value: 'Languages, artists, artworks' },
  { label: 'Collection', value: 'Condition, grade, quantity' },
  { label: 'Wishlist', value: 'Priority, wanted count' },
  { label: 'Groups', value: 'Shared lists, profile goals' },
  { label: 'Profiles', value: 'Public handle, trade desk' },
]

const lanes: { delay: string; height: string; tone: string }[][] = [
  [
    { delay: '0s', height: 'h-2.5', tone: 'bg-primary' },
    { delay: '-1.7s', height: 'h-7', tone: 'bg-primary' },
    { delay: '-3.2s', height: 'h-2.5', tone: 'bg-secondary' },
  ],
  [
    { delay: '-0.6s', height: 'h-2.5', tone: 'bg-secondary' },
    { delay: '-2.2s', height: 'h-2.5', tone: 'bg-primary-fixed-dim' },
    { delay: '-3.8s', height: 'h-6', tone: 'bg-primary' },
  ],
  [
    { delay: '-1.1s', height: 'h-6', tone: 'bg-primary' },
    { delay: '-2.6s', height: 'h-2.5', tone: 'bg-secondary' },
    { delay: '-4.1s', height: 'h-2.5', tone: 'bg-primary-fixed-dim' },
  ],
  [
    { delay: '-0.3s', height: 'h-2.5', tone: 'bg-primary-fixed-dim' },
    { delay: '-1.9s', height: 'h-2.5', tone: 'bg-primary' },
    { delay: '-3.5s', height: 'h-8', tone: 'bg-secondary' },
  ],
]

function SiteLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 font-headline-sm text-body-sm font-semibold text-on-primary transition-colors hover:bg-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      {children}
      <span aria-hidden="true" className="material-symbols-outlined text-[16px]">arrow_outward</span>
    </a>
  )
}

function Callout({ kicker, title, body }: { kicker: string; title: string; body: string }) {
  return (
    <div className="min-w-0 rounded-DEFAULT bg-surface-container-lowest p-space-md">
      <div className="font-label-tech text-[10px] uppercase tracking-wider text-primary">{kicker}</div>
      <h3 className="mt-1 font-headline-sm text-body-md font-semibold text-on-surface">{title}</h3>
      <p className="mt-1 font-body-sm text-body-sm leading-relaxed text-on-surface-variant">{body}</p>
    </div>
  )
}

function SectionLabel({ index, title, meta }: { index: string; title: string; meta: string }) {
  return (
    <div className="flex flex-col items-start gap-1 pb-space-md sm:flex-row sm:items-end sm:justify-between sm:gap-x-space-md">
      <div className="flex min-w-0 items-center gap-space-sm">
        <span className="font-label-tech text-label-tech font-semibold text-primary">[{index}]</span>
        <h2 className="font-headline-md text-headline-md text-on-surface">{title}</h2>
      </div>
      <span className="font-label-tech text-label-tech text-on-surface-variant">{meta}</span>
    </div>
  )
}

function MetaLine({ items }: { items: string[] }) {
  return (
    <p className="flex flex-wrap gap-x-3 gap-y-1 font-label-tech text-[11px] leading-relaxed text-outline">
      {items.map((item) => (
        <span key={item} className="whitespace-nowrap">{item}</span>
      ))}
    </p>
  )
}

function NoteField() {
  return (
    <div className="relative h-52 overflow-hidden rounded-DEFAULT bg-surface-container-lowest" aria-hidden="true">
      <div className="absolute inset-x-4 top-3 bottom-14 overflow-hidden">
        <div className="grid h-full grid-cols-4 motion-reduce:hidden">
          {lanes.map((notes, lane) => (
            <div key={lane} className="relative border-r border-outline-variant/20 last:border-r-0">
              {notes.map((note) => (
                <span key={note.delay} className="absolute left-1/2 top-0 -translate-x-1/2">
                  <span
                    className={`lane-note block w-5 rounded-xs ${note.height} ${note.tone}`}
                    style={{ animationDelay: note.delay }}
                  />
                </span>
              ))}
            </div>
          ))}
        </div>
        <div className="hidden h-full grid-cols-4 items-end motion-reduce:grid">
          {lanes.map((notes, lane) => (
            <div key={lane} className="flex flex-col items-center justify-end gap-2 border-r border-outline-variant/20 pb-1 last:border-r-0">
              {notes.map((note) => (
                <span key={note.delay} className={`block w-5 rounded-xs ${note.height} ${note.tone}`} />
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="absolute inset-x-5 bottom-10 h-px bg-primary shadow-[0_0_12px_var(--accent-glow)]" />
      <div className="absolute inset-x-0 bottom-3 flex items-center justify-between px-4 font-label-tech text-[10px] text-primary">
        <span>AAA</span>
        <span>ON CAMERA</span>
      </div>
    </div>
  )
}

function BrowserFrame({ host, children, className = '' }: { host: string; children: ReactNode; className?: string }) {
  return (
    <div className={`project-glow overflow-hidden rounded-lg bg-surface-container-low shadow-xl ${className}`} onMouseMove={trackGlow}>
      <div className="relative z-10">
        <div className="flex items-center gap-2 border-b border-outline-variant/20 bg-surface-container-highest/40 px-space-md py-2.5">
          <div aria-hidden="true" className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-error/70" />
            <span className="h-2.5 w-2.5 rounded-full bg-secondary-fixed/50" />
            <span className="h-2.5 w-2.5 rounded-full bg-tertiary/70" />
          </div>
          <span className="min-w-0 truncate font-label-tech text-[11px] text-outline">{host}</span>
        </div>
        {children}
      </div>
    </div>
  )
}

export function ProjectsPage() {
  const [active, setActive] = useState<SectionId>('pikas')
  const lenis = useLenis()
  const scrolledToHash = useRef(false)

  useEffect(() => {
    if (scrolledToHash.current) return
    const id = window.location.hash.slice(1)
    if (!sections.some((section) => section.id === id)) return
    const node = document.getElementById(id)
    if (!node) return

    let attempts = 0
    let timer = 0

    const attempt = () => {
      if (scrolledToHash.current) return
      attempts += 1
      if (lenis) {
        lenis.resize()
        if (lenis.limit > 0) {
          lenis.scrollTo(node, { immediate: true, force: true })
          scrolledToHash.current = true
          return
        }
      } else if (attempts > 8) {
        node.scrollIntoView()
        scrolledToHash.current = true
        return
      }
      if (attempts < 40) timer = window.setTimeout(attempt, 50)
    }

    attempt()
    return () => window.clearTimeout(timer)
  }, [lenis])

  useEffect(() => {
    const nodes = sections
      .map((section) => document.getElementById(section.id))
      .filter((node): node is HTMLElement => node !== null)

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0]
        const id = visible?.target.id
        if (id && sections.some((section) => section.id === id)) {
          setActive(id as SectionId)
        }
      },
      { rootMargin: '-20% 0px -50% 0px', threshold: [0.15, 0.35, 0.6] },
    )

    nodes.forEach((node) => observer.observe(node))
    return () => observer.disconnect()
  }, [])

  return (
    <div className="flex w-full flex-col">
      <div className="relative mx-auto w-full max-w-[1280px] overflow-hidden px-margin-mobile pb-24 pt-space-md md:px-margin md:pt-space-xl">
        <div className="pointer-events-none absolute left-1/4 top-12 -z-10 h-[500px] w-[500px] rounded-full bg-primary/10 blur-[140px]" />
        <div className="pointer-events-none absolute right-0 top-[46rem] -z-10 h-[420px] w-[420px] rounded-full bg-secondary/10 blur-[130px]" />

        <header className="mb-space-xl flex max-w-4xl flex-col items-start gap-space-sm">
          <h1 className="mt-space-xs font-display-hero text-headline-lg-mobile tracking-tight text-on-surface md:text-display-hero">
            Independent <span className="bg-gradient-to-r from-primary via-secondary to-tertiary-fixed bg-clip-text text-transparent">projects</span>
          </h1>
          <p className="max-w-3xl font-body-lg text-body-md leading-relaxed text-on-surface-variant md:text-body-lg">
            A catalog I created and maintain, the website for a Flash Flash Revolution community archive, and redesigns for two Cape Canaveral businesses.
          </p>
        </header>

        <nav aria-label="Projects on this page" className="overflow-hidden rounded-lg bg-surface-container-low">
          <ol className="grid grid-cols-1 md:grid-cols-3">
            {sections.map((section, index) => {
              const isActive = active === section.id
              return (
                <li key={section.id} className={index > 0 ? 'border-t border-outline-variant/30 md:border-l md:border-t-0' : ''}>
                  <a
                    href={`#${section.id}`}
                    aria-current={isActive ? 'location' : undefined}
                    className={`relative flex flex-col gap-space-sm px-space-md py-space-md transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary ${isActive ? 'bg-primary/10' : 'hover:bg-on-surface/[0.04]'}`}
                  >
                    <span aria-hidden="true" className={`absolute bottom-3 left-0 top-3 w-0.5 rounded-full ${isActive ? 'bg-primary' : 'bg-transparent'}`} />
                    <span className="flex items-center justify-between gap-space-sm">
                      <span className="font-label-tech text-label-tech text-primary">{section.index}</span>
                      <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-outline">arrow_downward</span>
                    </span>
                    <span className="min-w-0">
                      <span className="block font-headline-sm text-headline-sm font-semibold text-on-surface">{section.name}</span>
                      <span className="mt-0.5 block font-label-tech text-[11px] text-on-surface-variant">{section.role}</span>
                    </span>
                  </a>
                </li>
              )
            })}
          </ol>
        </nav>

        <section id="pikas" className="mt-16 scroll-mt-28 md:mt-24">
          <SectionLabel index="01" title="Pikas.info" meta="Creator & maintainer" />
          <article className="project-glow overflow-hidden rounded-lg bg-surface-container-low shadow-xl" onMouseMove={trackGlow}>
            <div className="relative z-10 flex flex-col gap-space-lg p-space-lg md:p-space-xl">
              <div className="grid grid-cols-1 items-start gap-gutter lg:grid-cols-12">
                <div className="flex min-w-0 flex-col gap-space-md lg:col-span-7">
                  <div className="flex flex-wrap items-center gap-x-space-md gap-y-1">
                    <span className="inline-flex items-center gap-1.5 font-label-tech text-[10px] uppercase tracking-wider text-secondary">
                      <span className="h-1.5 w-1.5 rounded-full bg-secondary motion-safe:animate-pulse" />
                      Active
                    </span>
                    <span className="font-label-tech text-label-tech text-outline">pikas.info</span>
                  </div>
                  <p className="font-body-lg text-body-md leading-relaxed text-on-surface md:text-body-lg">
                    Pikas.info is a catalog for Pikachu collectors. I created it, and I still maintain it. It started as my own collection spreadsheet. It is now a public catalog across languages, sets, and illustrators, with accounts so people can track what they own, what they want, and what they have up for trade.
                  </p>
                  <div>
                    <SiteLink href="https://pikas.info/">Open Pikas.info</SiteLink>
                  </div>
                </div>

                <div className="min-w-0 rounded-DEFAULT bg-surface-container-lowest p-space-md lg:col-span-5">
                  <div className="mb-space-sm flex items-center justify-between gap-space-sm">
                    <span className="font-label-tech text-label-tech text-outline">CATALOG.INDEX</span>
                    <span className="font-label-tech text-[10px] text-secondary">LIVE</span>
                  </div>
                  <div aria-hidden="true" className="mb-space-md flex items-center gap-2 rounded-full bg-surface-container px-3 py-2">
                    <span className="material-symbols-outlined text-[16px] text-outline">search</span>
                    <span className="font-label-tech text-[11px] text-outline">Search cards, sets, artists</span>
                    <span className="ml-auto h-3 w-px bg-primary motion-safe:animate-pulse" />
                  </div>
                  <dl>
                    {catalogRows.map((row) => (
                      <div key={row.label} className="flex flex-wrap items-baseline justify-between gap-x-space-sm gap-y-0.5 border-t border-outline-variant/20 py-2">
                        <dt className="font-label-tech text-[11px] uppercase tracking-wider text-outline">{row.label}</dt>
                        <dd className="font-body-sm text-body-sm text-on-surface">{row.value}</dd>
                      </div>
                    ))}
                  </dl>
                  <div className="mt-space-sm flex flex-wrap items-center justify-between gap-x-space-sm gap-y-1 border-t border-outline-variant/20 pt-space-sm font-label-tech text-[11px] text-outline">
                    <span>FOUNDER · PIKACARDS</span>
                    <span className="text-on-surface-variant">JUSTIN</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-gutter md:grid-cols-3">
                <Callout
                  kicker="Origin"
                  title="From a spreadsheet"
                  body="The first version was a personal sheet. The site is that same collection problem, opened up so other collectors can use it."
                />
                <Callout
                  kicker="Catalog"
                  title="Many ways through"
                  body="Browse by language, artist, or artwork, then filter on foil, rarity, edition, and variant. The catalog is the product, not a gallery of favorites."
                />
                <Callout
                  kicker="Accounts"
                  title="Owned, wanted, for trade"
                  body="Condition, grade, and quantity sit on each collected copy. Wishlists take a priority. Groups of cards can be shared, or shown as a goal on a public profile."
                />
              </div>
            </div>
          </article>
        </section>

        <section id="ffr" className="mt-16 scroll-mt-28 md:mt-24">
          <SectionLabel index="02" title="FFR Perfect Project" meta="Site creator · project maintainer" />
          <article className="project-glow overflow-hidden rounded-lg bg-surface-container-low shadow-xl" onMouseMove={trackGlow}>
            <div className="relative z-10 flex flex-col gap-space-lg p-space-lg md:p-space-xl">
              <div className="grid grid-cols-1 items-center gap-gutter lg:grid-cols-12">
                <div className="min-w-0 lg:col-span-5">
                  <div className="flex items-end justify-between gap-space-md">
                    <div>
                      <div className="font-display-hero text-[4.25rem] font-extrabold leading-none tracking-tight text-on-surface sm:text-[5.5rem]">
                        <span className="bg-gradient-to-br from-on-surface via-primary-fixed-dim to-primary bg-clip-text text-transparent">1,102</span>
                      </div>
                      <div className="mt-3 font-label-tech text-label-tech text-outline">UNIQUE SONGS</div>
                    </div>
                    <div className="pb-1 text-right">
                      <div className="font-headline-md text-headline-md text-primary">AAA</div>
                      <div className="font-label-tech text-[10px] uppercase tracking-wider text-outline">The bar</div>
                    </div>
                  </div>
                  <div className="mt-space-md">
                    <NoteField />
                  </div>
                </div>
                <div className="flex min-w-0 flex-col gap-space-md lg:col-span-7">
                  <div className="flex flex-wrap items-center gap-x-space-md gap-y-1">
                    <span className="inline-flex items-center gap-1.5 font-label-tech text-[10px] uppercase tracking-wider text-secondary">
                      <span className="h-1.5 w-1.5 rounded-full bg-secondary motion-safe:animate-pulse" />
                      Archive open
                    </span>
                    <span className="font-label-tech text-label-tech text-outline">ffrperfectproject.com</span>
                  </div>
                  <p className="font-body-lg text-body-md leading-relaxed text-on-surface md:text-body-lg">
                    The FFR Perfect Project collects on-camera AAAs of songs in Flash Flash Revolution, aimed at the full song list. I built the website and I maintain the project: the rules, the way videos come in, and the public page.
                  </p>
                  <p className="font-body-md text-body-md leading-relaxed text-on-surface-variant">
                    Website by Justin. Graphics by Zyxel. Project coordinators: Justin and SubaruPoptart.
                  </p>
                  <div>
                    <SiteLink href="https://ffrperfectproject.com/">Open FFR Perfect Project</SiteLink>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-gutter md:grid-cols-3">
                <Callout
                  kicker="Scope"
                  title="The whole list"
                  body="The public page frames the archive against 1,102 unique songs. Coverage is the point, not a highlight reel of the hardest charts."
                />
                <Callout
                  kicker="Rule"
                  title="On camera"
                  body="A video has to show live keytaps, the screen, or the player's hands. A screen recording by itself is not accepted."
                />
                <Callout
                  kicker="Queue"
                  title="First come"
                  body="Submissions arrive by email and go up in the order they come in. More than one AAA of the same song can be posted."
                />
              </div>
            </div>
          </article>
        </section>

        <section id="clients" className="mt-16 scroll-mt-28 md:mt-24">
          <SectionLabel index="03" title="Client redesigns" meta="Selected · Cape Canaveral" />
          <p className="mb-space-lg max-w-3xl font-body-lg text-body-md leading-relaxed text-on-surface-variant md:text-body-lg">
            Two businesses on the Space Coast. Each redesign leads with the room itself: what is on offer, when the doors are open, and how to show up.
          </p>
          <div className="grid grid-cols-1 items-start gap-gutter lg:grid-cols-2 lg:gap-8">
            <div className="min-w-0">
              <BrowserFrame host="emtikibar.bolt.host">
                <div className="relative overflow-hidden p-space-md md:p-space-lg">
                  <div className="pointer-events-none absolute -right-8 -top-10 h-40 w-40 rounded-full bg-primary/15 blur-3xl" />
                  <div className="relative flex flex-col gap-space-md">
                    <div className="flex flex-wrap items-center justify-between gap-x-space-sm gap-y-1">
                      <span className="font-label-tech text-[10px] uppercase tracking-wider text-primary">Cape Canaveral, Florida</span>
                      <span className="font-label-tech text-[10px] uppercase tracking-wider text-outline">Tiki bar</span>
                    </div>
                    <p className="font-headline-lg text-[1.85rem] leading-[1.02] tracking-tight text-on-surface md:text-[2.35rem]">
                      Cruise by
                      <br />
                      for a cold one.
                    </p>
                    <ul className="grid grid-cols-3 gap-space-sm">
                      {[
                        ['Fresh', 'Squeezed cocktails'],
                        ['Live', 'Music, select days'],
                        ['Local', 'Handmade eats'],
                      ].map(([label, detail]) => (
                        <li key={label} className="min-w-0">
                          <div className="font-headline-sm text-body-sm font-semibold text-on-surface">{label}</div>
                          <div className="font-body-sm text-[12px] leading-snug text-on-surface-variant">{detail}</div>
                        </li>
                      ))}
                    </ul>
                    <MetaLine items={['Sun 11–9', 'Mon–Tue closed', 'Wed–Thu 11–10', 'Fri–Sat 11–11']} />
                    <div>
                      <SiteLink href="https://emtikibar.bolt.host/">Open Ellie Mae&apos;s</SiteLink>
                    </div>
                  </div>
                </div>
              </BrowserFrame>
              <div className="mt-space-md flex flex-col gap-1">
                <h3 className="font-headline-sm text-headline-sm text-on-surface">Ellie Mae&apos;s Tiki Bar</h3>
                <p className="font-body-md text-body-md leading-relaxed text-on-surface-variant">
                  A neighborhood tiki bar. The page opens on the hangout — fresh cocktails, live music, food made in house — then puts the hours, Jackson Ave, and a way to call where a visitor will use them.
                </p>
              </div>
            </div>

            <div className="min-w-0 lg:mt-12">
              <BrowserFrame host="papa-vitos.bolt.host">
                <div className="relative overflow-hidden p-space-md md:p-space-lg">
                  <div className="pointer-events-none absolute -left-8 -top-10 h-40 w-40 rounded-full bg-secondary/15 blur-3xl" />
                  <div className="relative flex flex-col gap-space-md">
                    <div className="flex flex-wrap items-center justify-between gap-x-space-sm gap-y-1">
                      <span className="font-label-tech text-[10px] uppercase tracking-wider text-primary">Cape Canaveral, Florida</span>
                      <span className="font-label-tech text-[10px] uppercase tracking-wider text-outline">Italian · pizzeria</span>
                    </div>
                    <p className="font-headline-lg text-[1.85rem] leading-[1.02] tracking-tight text-on-surface md:text-[2.35rem]">
                      Good food.
                      <br />
                      Good people.
                      <br />
                      Good times.
                    </p>
                    <MetaLine items={['Hand-tossed', 'Made from scratch', 'Family owned', 'One slice at a time']} />
                    <ul className="grid grid-cols-2 gap-2">
                      {[
                        ['From the oven', 'Pizza, knots, calzone'],
                        ['The table', 'Parm, ziti, lasagna'],
                      ].map(([label, detail]) => (
                        <li key={label} className="min-w-0 rounded-DEFAULT bg-surface-container-lowest px-space-sm py-2">
                          <div className="font-label-tech text-[10px] uppercase tracking-wider text-primary">{label}</div>
                          <div className="mt-0.5 font-body-sm text-body-sm text-on-surface">{detail}</div>
                        </li>
                      ))}
                    </ul>
                    <MetaLine items={['Dine-in', 'Takeout', 'Catering', 'Open daily from 11']} />
                    <div>
                      <SiteLink href="https://papa-vitos.bolt.host/">Open Papa Vito&apos;s</SiteLink>
                    </div>
                  </div>
                </div>
              </BrowserFrame>
              <div className="mt-space-md flex flex-col gap-1">
                <h3 className="font-headline-sm text-headline-sm text-on-surface">Papa Vito&apos;s</h3>
                <p className="font-body-md text-body-md leading-relaxed text-on-surface-variant">
                  An Italian restaurant and pizzeria. Dough and sauces in the morning, the table in the evening, and catering when the night gets large — they size gatherings up to 150. The page is organized around the menu, the gathering, and the phone.
                </p>
              </div>
            </div>
          </div>
        </section>

        <aside className="mt-16 flex flex-col items-start justify-between gap-space-md border-t border-outline-variant/30 pt-space-lg md:mt-24 md:flex-row md:items-center">
          <p className="max-w-xl font-body-md text-body-md leading-relaxed text-on-surface-variant">
            The airline platform, payment gateways, and flight-operations work are on the home page.
          </p>
          <Link to="/" className="inline-flex shrink-0 items-center gap-space-xs font-label-tech text-label-tech text-primary transition-colors hover:text-primary-fixed">
            <span>Production systems</span>
            <span aria-hidden="true" className="material-symbols-outlined text-[14px]">arrow_forward</span>
          </Link>
        </aside>
      </div>
    </div>
  )
}
