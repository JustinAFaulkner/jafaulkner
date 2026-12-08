import { Link } from 'react-router-dom'

const languages = ['VB.NET', 'C#', 'SQL Server', 'JavaScript', 'TypeScript', 'HTML/CSS', 'PHP']

const frameworks = [
  { cat: 'Cloud infrastructure', name: 'Azure Cloud Services', desc: 'App Services, Azure SQL, Functions, Key Vault, and secure storage.' },
  { cat: 'Enterprise runtime', name: '.NET & .NET Core', desc: 'Enterprise desktop runtimes, ASP.NET Web APIs, microservices, and LINQ.' },
  { cat: 'Payment security', name: 'TokenEx Tokenization', desc: 'PCI-DSS scope reduction, sensitive PAN tokenization, secure payment routing.' },
  { cat: 'Identity & auth', name: 'Auth0 Security', desc: 'OAuth2/OIDC token verification, federated SSO, and RBAC policy enforcement.' },
  { cat: 'Integration layer', name: 'REST APIs & Webhooks', desc: 'Multi-gateway payment pipelines, asynchronous callbacks, retry queues.' },
  { cat: 'Front-end UI', name: 'Angular / Web Apps', desc: 'Component-based client web portals, reactive RxJS forms, payment token UI.' },
  { cat: 'Dynamic engine', name: 'Liquid Templating', desc: 'Flight ticket documents, carrier receipts, dynamic localized passenger itineraries.' },
  { cat: 'DevOps & release', name: 'Git & CI/CD Pipelines', desc: 'Automated test runs, versioned client deployments, Azure DevOps release pipelines.' },
]

const sidePlatforms = [
  { name: 'Firebase', role: 'for authentication' },
  { name: 'Stripe', role: 'for payments' },
  { name: 'discord.js', role: 'for integrations' },
]

const workflow = [
  {
    icon: 'edit_square',
    title: 'Editors & Environments',
    desc: 'VS Code, Visual Studio Enterprise, JetBrains Rider, GitHub Copilot, and Cursor. Tuned for swift navigation across large enterprise codebases and multi-project solutions.',
    tags: ['VS Enterprise', 'Rider', 'VS Code', 'Cursor'],
  },
  {
    icon: 'psychology',
    title: 'Engineering Mindset',
    desc: 'Keyboard-driven development and agentic AI tools, used alongside manual engineering fundamentals.',
    tags: ['Copilot', 'Prompt Engineering', 'Code Review'],
  },
  {
    icon: 'auto_awesome',
    title: 'Prototyping',
    desc: 'Bolt.new for app drafts, and Stitch, Google\'s AI mockup tool, for interface explorations.',
    tags: ['Bolt.new', 'Stitch'],
  },
  {
    icon: 'lock',
    title: 'Security & Diagnostics',
    desc: 'Postman and Fiddler for API tracing and payload signing verification. SQL Server Profiler, Application Insights, and Azure Monitor for real-time latency inspection.',
    tags: ['Postman', 'App Insights', 'SQL Profiler'],
  },
  {
    icon: 'account_tree',
    title: 'Release automation',
    desc: 'Azure Pipelines configured for automated builds and deployments, including publishing NuGet packages from those pipelines.',
    tags: ['Azure Pipelines', 'NuGet', 'Deployments'],
  },
]

const principles = [
  'Engineer with a problem-first mindset, prioritizing reliability, maintainability, and purposeful simplicity.',
  'The best solutions balance technical excellence with practical constraints, address genuine user needs, and evolve alongside the businesses they support.'
]

function SectionHeading({ index, title, tone }: { index: string; title: string; tone: string }) {
  return (
    <div className="mb-8 flex items-center gap-space-sm sm:mb-10">
      <span className={`font-label-tech text-label-tech font-semibold ${tone}`}>[{index}]</span>
      <h2 className="font-headline-md text-headline-md text-on-surface">{title}</h2>
    </div>
  )
}

export function StackPage() {
  return (
    <div className="flex w-full flex-col">
      <div className="relative mx-auto w-full max-w-[1280px] overflow-hidden px-margin-mobile pb-24 pt-space-md md:px-margin md:pt-space-xl">
        <div className="pointer-events-none absolute left-1/4 top-12 -z-10 h-[500px] w-[500px] rounded-full bg-primary/10 blur-[140px]"></div>
        <div className="pointer-events-none absolute right-10 top-[40rem] -z-10 h-[420px] w-[420px] rounded-full bg-tertiary/10 blur-[120px]"></div>

        <header className="mb-space-xl flex max-w-4xl flex-col items-start gap-space-sm">
          <h1 className="mt-space-xs font-display-hero text-headline-lg-mobile tracking-tight text-on-surface md:text-display-hero">
            Stack &amp; <span className="bg-gradient-to-r from-primary via-secondary to-tertiary-fixed bg-clip-text text-transparent">Tooling</span>
          </h1>
          <p className="max-w-4xl font-body-lg text-body-md leading-relaxed text-on-surface-variant md:text-body-lg">
            Languages and platforms I have worked in across aviation software and payment infrastructure.
          </p>
        </header>

        <section>
          <SectionHeading index="01" title="Languages" tone="text-primary" />
          <ol className="flex flex-wrap items-baseline gap-x-8 gap-y-6 border-t border-outline-variant/40 pt-8 md:gap-x-12 md:gap-y-8 md:pt-10">
            {languages.map((name, index) => (
              <li key={name} className="flex items-baseline gap-2.5">
                <span className="font-label-tech text-[11px] tracking-[0.16em] text-primary">{String(index + 1).padStart(2, '0')}</span>
                <span className="font-display-hero text-[2rem] leading-none tracking-tight text-on-surface md:text-[3.15rem]">{name}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-20 md:mt-28">
          <SectionHeading index="02" title="Frameworks & Infrastructure" tone="text-tertiary" />
          <div className="border-t border-outline-variant/40">
            {frameworks.map((item) => (
              <article key={item.name} className="group grid grid-cols-1 gap-y-1 border-b border-outline-variant/40 py-5 lg:grid-cols-[12.5rem_minmax(0,15rem)_1fr] lg:items-baseline lg:gap-x-8">
                <p className="font-label-tech text-[11px] uppercase tracking-[0.14em] text-tertiary">{item.cat}</p>
                <h3 className="font-headline-sm text-body-lg font-semibold text-on-surface transition-colors group-hover:text-primary-fixed-dim">{item.name}</h3>
                <p className="font-body-sm text-body-sm leading-relaxed text-on-surface-variant">{item.desc}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="mt-20 md:mt-28">
          <SectionHeading index="03" title="Smaller Projects" tone="text-primary" />
          <p className="max-w-2xl font-body-md text-body-md leading-relaxed text-on-surface-variant">
            Third-party platforms from smaller projects, kept apart from the production stack above.
          </p>
          <ul className="mt-6 flex flex-wrap items-baseline gap-x-8 gap-y-3">
            {sidePlatforms.map((item) => (
              <li key={item.name} className="font-body-lg text-body-lg">
                <span className="font-semibold text-on-surface">{item.name}</span>
                <span className="text-on-surface-variant"> {item.role}</span>
              </li>
            ))}
          </ul>
          <p className="mt-6 max-w-2xl font-body-sm text-body-sm leading-relaxed text-on-surface-variant">
            Also familiar with hosted site platforms, including Webflow and SquareSpace.
          </p>
        </section>

        <section className="mt-20 md:mt-28">
          <SectionHeading index="04" title="Development Workflow" tone="text-secondary" />
          <ol>
            {workflow.map((item, index) => (
              <li key={item.title} className={`relative grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-5 md:grid-cols-[1.25rem_minmax(0,42rem)] md:gap-x-8 ${index < workflow.length - 1 ? 'pb-10' : ''}`}>
                {index < workflow.length - 1 && <span aria-hidden="true" className="absolute -bottom-3 left-[9px] top-3 w-px bg-secondary/50"></span>}
                <div className="flex justify-center">
                  <span aria-hidden="true" className="relative z-10 mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-secondary ring-4 ring-background"></span>
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-space-sm">
                    <span className="material-symbols-outlined text-[18px] text-secondary">{item.icon}</span>
                    <h3 className="font-headline-sm text-body-lg font-semibold text-on-surface">{item.title}</h3>
                  </div>
                  <p className="mt-2 font-body-sm text-body-sm leading-relaxed text-on-surface-variant">{item.desc}</p>
                  <p className="mt-2 font-label-tech text-[11px] tracking-wide text-outline">{item.tags.join('  ·  ')}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-20 md:mt-28">
          <SectionHeading index="05" title="Engineering Philosophy" tone="text-primary" />
          <ul className="flex flex-col gap-2">
            {principles.map((line) => (
              <li key={line} className="font-display-hero text-[1rem] leading-tight tracking-tight text-on-surface sm:text-[1rem] lg:text-[1.35rem]">{line}</li>
            ))}
          </ul>
          <Link to="/experience" className="mt-8 inline-flex items-center gap-space-xs font-label-tech text-label-tech text-primary transition-colors hover:text-primary-fixed">
            <span>View Production History</span>
            <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
          </Link>
        </section>
      </div>
    </div>
  )
}
