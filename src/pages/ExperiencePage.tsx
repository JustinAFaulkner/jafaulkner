import { CompanyLink } from '../components/CompanyLink'
import { trackGlow } from '../lib/trackGlow'

const employments = [
  {
    company: 'Takeflite Solutions / Portside',
    sites: [
      { name: 'Takeflite Solutions', href: 'https://portside.co/products/takeflite/' },
      { name: 'Portside', href: 'https://portside.co/' },
    ],
    context: 'Acquired by Portside, 2024',
    period: '2019 - Present',
    location: 'Remote',
    focus: 'text-primary',
    summary:
      'One continuous seat, from customer support into software engineering, on the airline operation system trusted by more than 60 regional airlines and charter operators. Lead engineer and architect of the payment solution space (12 global payment gateway integrations, handling thousands of weekly transactions) and a core developer of the application.',
    tags: ['C#', '.NET', 'SQL', 'Payments', 'Aviation', 'Azure'],
    phases: [
      {
        period: 'JUN 2024 - Present',
        role: 'Software Engineer',
        location: 'Remote',
        description:
          'Portside acquired Takeflite, and the development role continued. Scope grew with time: lead engineer and architect of the payment solution space, and a core developer of the Takeflite desktop application. Integrated AI-assisted development into engineering workflows, reviewing and refining AI-generated implementations to accelerate feature delivery and defect resolution while maintaining code quality.',
      },
      {
        period: 'SEP 2021 - JUN 2024',
        role: 'Software Engineer',
        location: 'Remote',
        description:
          'Maintained and extended the core application and services while learning more of the stack, playing a dual-role of developer and liaison between customer success and product/engineering. Built eight payment gateway integrations from scratch, extended existing ones, and began standardizing how gateways are implemented, including resilient payment routing and idempotent transaction handling. Moving from support into development kept customer needs and the technical fix in the same hands - schedules, revenue accounting, and the mission-critical transactions those airlines run on.',
      },
      {
        period: 'NOV 2019 - SEP 2021',
        role: 'Customer Support',
        location: 'Remote',
        description:
          'Supported airline operations globally: troubleshooting and helping operators use the system. That work built a detailed picture of the aviation industry and a first reading of the application and service code. Resolved thousands of support tickets during this time, triaging and documenting system bugs including recommended code fixes based on read-only code access.',
      },
    ],
  },
  {
    company: 'Northern Alaska Tour Company',
    sites: [{ name: 'Northern Alaska Tour Company', href: 'https://www.northernalaska.com/' }],
    context: 'Guest services through project work',
    period: '2013 - 2025',
    location: 'Fairbanks, then remote',
    focus: 'text-tertiary',
    summary:
      'Twelve years with one operator, overlapping the Takeflite years. The work moved from the ramp in Fairbanks to reservations leadership, then to remote project work: system setup, internal tools, and whatever the operation needed next.',
    tags: ['Aviation', 'Operations', 'Reservations', 'SquareSpace', 'HTML/PHP'],
    phases: [
      {
        period: '2018 - 2025',
        role: 'Project Specialist',
        location: 'Remote',
        description:
          'System setup and maintenance, improvements to internal processes and programs, and additional work as needed, including accounting.',
      },
      {
        period: '2016 -2018',
        role: 'Guest Services & Reservations Lead',
        location: 'Fairbanks',
        description:
          'Oversight of guest services and reservations through the start of day, customer issues, and higher-responsibility tasks. Handled system migration and setup for tour and flight activity, including creative use of the systems to get the operation done. Built and maintained internal websites with SquareSpace and HTML/PHP.',
      },
      {
        period: '2013 - 2016',
        role: 'Guest Services',
        location: 'Fairbanks',
        description:
          'Tour preparation, guest briefings, aircraft loading and unloading, and ramp operations.',
      },
    ],
  },
]

export function ExperiencePage() {
  return (
    <div className="flex flex-col w-full">
      <div className="relative w-full max-w-[1280px] mx-auto px-margin-mobile md:px-margin pt-space-md md:pt-space-xl pb-24 overflow-hidden">
        <div className="absolute top-12 left-1/4 w-[500px] h-[500px] bg-primary/10 rounded-full blur-[140px] pointer-events-none -z-10"></div>
        <div className="absolute top-[40rem] right-10 w-[420px] h-[420px] bg-tertiary/10 rounded-full blur-[120px] pointer-events-none -z-10"></div>

        <header className="flex flex-col items-start gap-space-sm max-w-4xl mb-space-md">
          <h1 className="font-display-hero text-headline-lg-mobile md:text-display-hero text-on-surface tracking-tight mt-space-xs">
            Production <span className="bg-gradient-to-r from-primary via-secondary to-tertiary-fixed text-transparent bg-clip-text">experience</span>
          </h1>
          <p className="font-body-lg text-body-md md:text-body-lg text-on-surface-variant max-w-4xl leading-relaxed">From operational insight to engineering excellence.</p>
        </header>

        <div className="flex flex-col gap-gutter">
          {employments.map((job, i) => (
            <div key={job.company} className="project-glow bg-surface-container-low rounded-lg p-space-lg md:p-space-xl shadow-lg relative overflow-hidden" onMouseMove={trackGlow}>
              <div className={`absolute -right-8 -top-8 w-40 h-40 ${i === 0 ? 'bg-primary/10' : 'bg-tertiary/10'} rounded-full blur-2xl`}></div>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter relative z-10">
                <div className="lg:col-span-3 flex flex-col gap-space-xs">
                  <span className={`font-headline-sm text-headline-sm text-on-surface font-bold ${job.focus}`}>{job.period}</span>
                  <span className="font-label-tech text-label-tech text-on-surface-variant">{job.location}</span>
                </div>
                <div className="lg:col-span-9 min-w-0 flex flex-col gap-space-sm">
                  <div>
                    <h3 className="font-headline-md text-headline-md text-on-surface font-bold">
                      {job.sites.map((site, index) => (
                        <span key={site.href}>
                          {index > 0 ? ' / ' : null}
                          <CompanyLink href={site.href}>{site.name}</CompanyLink>
                        </span>
                      ))}
                    </h3>
                    <span className={`font-headline-sm text-body-md ${job.focus} font-semibold`}>{job.context}</span>
                  </div>
                  <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">{job.summary}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {job.tags.map((tag) => (
                      <span key={tag} className="px-2 py-0.5 rounded bg-surface-container-high font-label-tech text-[11px] text-on-surface-variant">{tag}</span>
                    ))}
                  </div>
                  <div className="flex flex-col gap-space-md pt-space-sm">
                    {job.phases.map((phase) => (
                      <div key={phase.period} className="border-t border-outline-variant/20 pt-space-md grid grid-cols-1 sm:grid-cols-[9.5rem_minmax(0,1fr)] gap-x-space-md gap-y-1">
                        <div className="min-w-0">
                          <div className={`font-label-tech text-label-tech ${job.focus}`}>{phase.period}</div>
                          <div className="font-label-tech text-[10px] text-outline uppercase tracking-wider">{phase.location}</div>
                        </div>
                        <div className="min-w-0">
                          <h4 className="font-headline-sm text-body-md text-on-surface font-semibold">{phase.role}</h4>
                          <p className="font-body-sm text-body-sm text-on-surface-variant leading-relaxed mt-1">{phase.description}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="project-glow relative mt-space-xl overflow-hidden rounded-lg bg-surface-container-lowest p-space-lg shadow-2xl md:p-space-xl" onMouseMove={trackGlow}>
          <div className="relative z-10 flex items-center gap-space-sm mb-space-md">
            <span className="material-symbols-outlined text-tertiary text-[24px]">school</span>
            <h2 className="font-headline-md text-headline-md text-on-surface">Education</h2>
          </div>
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-baseline justify-between gap-space-xs py-space-sm border-t border-outline-variant/20">
            <div className="min-w-0">
              <span className="font-headline-sm text-body-md text-on-surface font-semibold">University of Alaska Fairbanks</span>
              <span className="font-body-sm text-body-sm text-on-surface-variant sm:ml-2 block sm:inline">Computer Science Coursework</span>
            </div>
            <span className="font-label-tech text-label-tech text-outline">2013 - 2015</span>
          </div>
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-baseline justify-between gap-space-xs py-space-sm border-t border-outline-variant/20">
            <div className="min-w-0">
              <span className="font-headline-sm text-body-md text-on-surface font-semibold">Pikes Peak Community College</span>
              <span className="font-body-sm text-body-sm text-on-surface-variant sm:ml-2 block sm:inline">Computer Science Coursework</span>
            </div>
            <span className="font-label-tech text-label-tech text-outline">2011 - 2013</span>
          </div>
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-baseline justify-between gap-space-xs py-space-sm border-t border-outline-variant/20">
            <div className="min-w-0">
              <span className="font-headline-sm text-body-md text-on-surface font-semibold">Lebanon High School</span>
              <span className="font-body-sm text-body-sm text-on-surface-variant sm:ml-2 block sm:inline">Graduated as Salutatorian with 3.89 GPA</span>
            </div>
            <span className="font-label-tech text-label-tech text-outline">2007 - 2011</span>
          </div>
        </div>
      </div>
    </div>
  )
}
