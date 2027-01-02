import { type FormEvent, type ReactNode, useState } from 'react'
import { Link } from 'react-router-dom'

export type ContractStatus = 'draft' | 'ready' | 'active' | 'terminated'
export type ContractDisplayStatus = ContractStatus | 'ended'
export type HostingChoice = 'self' | 'provider'
export type DomainChoice = 'self' | 'managed'
export type ProjectPayment = 'upfront' | 'on_delivery' | 'split'

export type Contract = {
  id: number
  account_id: number
  template_id: string
  template_name: string
  title: string
  status: ContractStatus
  display_status: ContractDisplayStatus
  company_name: string
  contact_name: string
  contact_email: string
  provider_name: string
  provider_email: string
  effective_date: string
  end_date: string
  governing_law: string
  hosting: HostingChoice
  domain: DomainChoice
  project_payment: ProjectPayment
  refresh_cents: number
  hosting_cents: number
  domain_cents: number
  hourly_cents: number
  accepted_name: string | null
  accepted_at: string | null
  accepted_account_id: number | null
}

export type ContractDraft = {
  template_id: string
  company_name: string
  contact_name: string
  contact_email: string
  provider_name: string
  provider_email: string
  effective_date: string
  end_date: string
  hosting: HostingChoice | ''
  domain: DomainChoice | ''
  project_payment: ProjectPayment
  refresh: string
  hosting_rate: string
  domain_rate: string
  hourly: string
}

export type ContractTemplate = {
  id: string
  name: string
  title: string
  governing_law: string
  refresh_cents: number
  hosting_cents: number
  domain_cents: number
  hourly_cents: number
  project_payment: ProjectPayment
}

const fieldClass =
  'w-full bg-surface-container-lowest text-on-surface px-2.5 py-1.5 rounded font-body-sm text-body-sm focus:outline-hidden focus:ring-2 focus:ring-primary focus:bg-surface transition-all placeholder:text-outline/60'
const labelClass = 'font-label-tech text-[10px] leading-none tracking-wide text-on-surface-variant uppercase'
const buttonClass =
  'px-3 py-1.5 rounded bg-surface-container-highest text-on-surface font-label-tech text-label-tech hover:bg-primary hover:text-on-primary transition-all disabled:opacity-70'
const ghostClass = 'font-label-tech text-label-tech text-on-surface-variant hover:text-primary-fixed-dim transition-colors'

export const WEBSITE_TEMPLATE: ContractTemplate = {
  id: 'website-redesign',
  name: 'Website redesign agreement',
  title: 'Website Refresh & Ongoing Services',
  governing_law: 'Tennessee',
  refresh_cents: 50000,
  hosting_cents: 2000,
  domain_cents: 500,
  hourly_cents: 3000,
  project_payment: 'upfront',
}

export function centsToAmount(cents: number): string {
  return (cents / 100).toFixed(2)
}

export function formatUsd(cents: number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100)
}

export function formatIsoDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return value
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(date)
}

export function formatAcceptedAt(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})$/.exec(value)
  if (!match) return value
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), Number(match[4]), Number(match[5]), Number(match[6])))
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC',
    timeZoneName: 'short',
  }).format(date)
}

export function contractStatusLabel(status: ContractDisplayStatus): string {
  if (status === 'draft') return 'Draft'
  if (status === 'ready') return 'Ready'
  if (status === 'active') return 'Active'
  if (status === 'ended') return 'Ended'
  if (status === 'terminated') return 'Terminated'
  return 'Contract'
}

const statusIconClass = 'portal-line-status-icon'

function CheckCircleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={statusIconClass} fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="12" cy="12" r="8.25" />
      <path d="m8.3 12.2 2.6 2.6 4.9-5.3" />
    </svg>
  )
}

function WarningIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={statusIconClass} fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M12 3.75 20.25 20.25H3.75L12 3.75Z" />
      <path d="M12 9.1v5.2" />
      <path d="M12 17.15h.01" />
    </svg>
  )
}

export function PortalLineStatus({
  label,
  complete = false,
  overdue = false,
}: {
  label: string
  complete?: boolean
  overdue?: boolean
}) {
  if (complete) {
    return (
      <span className="inline-flex items-center gap-1 portal-line-status-ok">
        <CheckCircleIcon />
        {label}
      </span>
    )
  }
  if (overdue) {
    return (
      <span className="inline-flex items-center gap-1 portal-line-status-overdue">
        <WarningIcon />
        {label}
      </span>
    )
  }
  return label
}

export function paymentLabel(value: ProjectPayment): string {
  if (value === 'on_delivery') return '100% due on delivery'
  if (value === 'split') return '50% on signing / 50% on delivery'
  return '100% due on signing'
}

export function draftFromAccount(account: { company_name: string; contact_name: string; contact_email: string }, providerEmail: string): ContractDraft {
  return {
    template_id: WEBSITE_TEMPLATE.id,
    company_name: account.company_name,
    contact_name: account.contact_name,
    contact_email: account.contact_email,
    provider_name: 'Justin Faulkner',
    provider_email: providerEmail,
    effective_date: '',
    end_date: '',
    hosting: '',
    domain: '',
    project_payment: WEBSITE_TEMPLATE.project_payment,
    refresh: centsToAmount(WEBSITE_TEMPLATE.refresh_cents),
    hosting_rate: centsToAmount(WEBSITE_TEMPLATE.hosting_cents),
    domain_rate: centsToAmount(WEBSITE_TEMPLATE.domain_cents),
    hourly: centsToAmount(WEBSITE_TEMPLATE.hourly_cents),
  }
}

export function draftFromContract(contract: Contract): ContractDraft {
  return {
    template_id: contract.template_id,
    company_name: contract.company_name,
    contact_name: contract.contact_name,
    contact_email: contract.contact_email,
    provider_name: contract.provider_name,
    provider_email: contract.provider_email,
    effective_date: contract.effective_date,
    end_date: contract.end_date,
    hosting: contract.hosting,
    domain: contract.domain,
    project_payment: contract.project_payment,
    refresh: centsToAmount(contract.refresh_cents),
    hosting_rate: centsToAmount(contract.hosting_cents),
    domain_rate: centsToAmount(contract.domain_cents),
    hourly: centsToAmount(contract.hourly_cents),
  }
}

export function monthlyTotal(contract: Pick<Contract, 'hosting' | 'domain' | 'hosting_cents' | 'domain_cents'>): number {
  let total = 0
  if (contract.hosting === 'provider') total += contract.hosting_cents
  if (contract.domain === 'managed') total += contract.domain_cents
  return total
}

function Fill({ children }: { children: ReactNode }) {
  return <span className="contract-fill">{children}</span>
}

function Choice({
  checked,
  title,
  price,
  children,
}: {
  checked: boolean
  title: string
  price: string
  children: ReactNode
}) {
  return (
    <div className={`rounded border px-3 py-2 ${checked ? 'border-neutral-800 bg-neutral-50' : 'border-neutral-300'}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-body-sm text-body-sm text-black">{checked ? '☑' : '☐'} {title}</p>
        <p className="font-label-tech text-label-tech text-black"><Fill>{price}</Fill></p>
      </div>
      <p className="mt-1 font-body-sm text-body-sm text-neutral-800 leading-relaxed">{children}</p>
    </div>
  )
}

function Section({ number, title, children }: { number: string; title: string; children: ReactNode }) {
  return (
    <section className="border-t border-neutral-300 pt-4">
      <h2 className="mb-2 text-[1.5rem] leading-8 font-semibold text-black">
        <span className="mr-2 font-label-tech text-label-tech text-neutral-600">{number}</span>
        {title}
      </h2>
      <div className="space-y-2 font-body-sm text-body-sm text-neutral-800 leading-relaxed">{children}</div>
    </section>
  )
}

export function ContractDocument({ contract }: { contract: Contract }) {
  const total = monthlyTotal(contract)
  const clientSign = contract.contact_name
    ? `${contract.contact_name}${contract.company_name ? ` — ${contract.company_name}` : ''}`
    : contract.company_name
  return (
    <article className="contract-sheet border border-neutral-300 rounded p-space-sm sm:p-space-md bg-white text-black print:border-0 print:bg-white print:text-black">
      <p className="font-label-tech text-[10px] uppercase tracking-wide text-neutral-600">Service agreement</p>
      <h1 className="mt-1 text-[1.75rem] leading-9 font-semibold text-black">{contract.title || 'Website Refresh & Ongoing Services'}</h1>
      <p className="mt-2 font-body-sm text-body-sm text-neutral-800">
        This Agreement sets out the one-time website refresh fee, optional monthly services, and terms for additional work. Checkboxes mark the Client&apos;s selected preferences.
      </p>
      <dl className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2 font-body-sm text-body-sm">
        <div><dt className="font-label-tech text-[10px] leading-none tracking-wide text-neutral-600 uppercase">Provider (you)</dt><dd className="text-black"><Fill>{contract.provider_name}</Fill></dd></div>
        <div><dt className="font-label-tech text-[10px] leading-none tracking-wide text-neutral-600 uppercase">Provider email</dt><dd className="text-black break-all"><Fill>{contract.provider_email}</Fill></dd></div>
        <div><dt className="font-label-tech text-[10px] leading-none tracking-wide text-neutral-600 uppercase">Client contact name</dt><dd className="text-black"><Fill>{contract.contact_name}</Fill></dd></div>
        <div><dt className="font-label-tech text-[10px] leading-none tracking-wide text-neutral-600 uppercase">Client business name</dt><dd className="text-black"><Fill>{contract.company_name}</Fill></dd></div>
        <div><dt className="font-label-tech text-[10px] leading-none tracking-wide text-neutral-600 uppercase">Client email</dt><dd className="text-black break-all"><Fill>{contract.contact_email}</Fill></dd></div>
        <div><dt className="font-label-tech text-[10px] leading-none tracking-wide text-neutral-600 uppercase">Effective date</dt><dd className="text-black"><Fill>{formatIsoDate(contract.effective_date)}</Fill></dd></div>
        <div><dt className="font-label-tech text-[10px] leading-none tracking-wide text-neutral-600 uppercase">End date</dt><dd className="text-black"><Fill>{formatIsoDate(contract.end_date)}</Fill></dd></div>
        <div><dt className="font-label-tech text-[10px] leading-none tracking-wide text-neutral-600 uppercase">Status</dt><dd className="text-black">{contractStatusLabel(contract.display_status)}</dd></div>
      </dl>

      <div className="mt-5 space-y-5">
        <Section number="01" title="Project fee — website refresh">
          <p>
            Client agrees to pay a one-time project fee of <strong className="text-black"><Fill>{formatUsd(contract.refresh_cents)} USD</Fill></strong> for a website refresh of Client&apos;s existing web presence, including delivery of the completed site and source files as applicable under the hosting option selected below.
          </p>
          <p>
            The project fee includes two (2) rounds of reasonable revisions requested during the refresh, not to exceed one (1) hour of additional work each. Those rounds are included in the project fee. Further changes, or time beyond one hour in a given round, are Additional Work (Section 05).
          </p>
          <p className="font-label-tech text-[10px] leading-none tracking-wide text-neutral-600 uppercase">Project fee payment (check one)</p>
          <p className="text-black"><Fill>{paymentLabel(contract.project_payment)}</Fill></p>
        </Section>

        <Section number="02" title="Hosting">
          <p>Select one hosting option. Only the checked option applies.</p>
          <Choice checked={contract.hosting === 'self'} title="Self-hosted" price="No extra charge from Provider">
            Provider hands over the source and published site. Client hosts and maintains the site thereafter. Provider has no ongoing hosting obligations under this option.
          </Choice>
          <Choice checked={contract.hosting === 'provider'} title="Hosted by Provider" price={`${formatUsd(contract.hosting_cents)} / month`}>
            Includes hosting and routine hosting upkeep only. Does not include domain management, content updates, design changes, new features, SEO campaigns, or marketing. Routine upkeep means keeping the hosting environment running (renewals of hosting infrastructure as needed, basic availability monitoring, and applying routine platform updates required to keep the site online).
          </Choice>
          <p>
            Provider-hosted service does not include a formal uptime SLA. Provider will use commercially reasonable efforts to keep the site available and will address hosting outages promptly after becoming aware of them. SSL/HTTPS for the hosted site is included when Hosted by Provider is selected.
          </p>
        </Section>

        <Section number="03" title="Domain management">
          <p>Select one domain option. Only the checked option applies.</p>
          <Choice checked={contract.domain === 'self'} title="Self-managed" price="No additional charge from Provider">
            Client manages DNS, renewals, and registrar account access. Provider is not responsible for domain expiration or DNS configuration under this option.
          </Choice>
          <Choice checked={contract.domain === 'managed'} title="Managed by Provider" price={`${formatUsd(contract.domain_cents)} / month + domain renewal costs`}>
            Provider manages the domain on Client&apos;s behalf. Domain renewal costs are billed onwards at actual cost with no additional upcharge from Provider. The domain will be registered (or remain registered) in Client&apos;s name whenever the registrar allows; Client remains the beneficial owner of the domain.
          </Choice>
        </Section>

        <Section number="04" title="Monthly services summary">
          <div className="overflow-x-auto border border-neutral-300 rounded">
            <table className="w-full text-left">
              <thead className="bg-neutral-100">
                <tr className="font-label-tech text-[10px] uppercase tracking-wide text-neutral-600">
                  <th className="px-2 py-1.5 font-medium">Service</th>
                  <th className="px-2 py-1.5 font-medium">Selection</th>
                  <th className="px-2 py-1.5 font-medium text-right">Monthly</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-t border-neutral-300">
                  <td className="px-2 py-1.5">Hosting</td>
                  <td className="px-2 py-1.5">{contract.hosting === 'provider' ? 'Hosted by Provider' : 'Self-hosted'}</td>
                  <td className="px-2 py-1.5 text-right tabular-nums"><Fill>{contract.hosting === 'provider' ? formatUsd(contract.hosting_cents) : formatUsd(0)}</Fill></td>
                </tr>
                <tr className="border-t border-neutral-300">
                  <td className="px-2 py-1.5">Domain management</td>
                  <td className="px-2 py-1.5">{contract.domain === 'managed' ? 'Managed by Provider' : 'Self-managed'}</td>
                  <td className="px-2 py-1.5 text-right tabular-nums"><Fill>{contract.domain === 'managed' ? formatUsd(contract.domain_cents) : formatUsd(0)}</Fill></td>
                </tr>
                <tr className="border-t border-neutral-300">
                  <td className="px-2 py-1.5 font-semibold text-black" colSpan={2}>Recurring total (excluding domain renewals)</td>
                  <td className="px-2 py-1.5 text-right font-semibold tabular-nums text-black"><Fill>{formatUsd(total)} / mo</Fill></td>
                </tr>
              </tbody>
            </table>
          </div>
          {contract.domain === 'managed' && (
            <p>Domain renewal fees are separate and billed at cost when due (typically annually).</p>
          )}
        </Section>

        <Section number="05" title="Additional work">
          <p>
            All additional required work on the site outside the included refresh scope and revision rounds will be billed hourly at <strong className="text-black"><Fill>{formatUsd(contract.hourly_cents)} USD per hour</Fill></strong>, unless otherwise agreed upon in writing. Additional Work has a <strong className="text-black">minimum charge of one (1) hour</strong> and is billed in one-hour increments; partial hours round up to the next full hour. Provider reserves the right to turn down specific work requests as Provider sees fit.
          </p>
          <p>
            Before starting Additional Work estimated to exceed two (2) hours, Provider will confirm scope and an approximate hour estimate with Client. Urgent or same-day requests may be declined or scheduled at Provider&apos;s discretion.
          </p>
        </Section>

        <Section number="06" title="Billing">
          <p>
            Billing for monthly services (hosting and/or domain management) is <strong className="text-black">in advance for the month</strong>. Domain renewal costs, when applicable, are billed when incurred or shortly before renewal is due.
          </p>
          <p>
            Invoices are due upon receipt unless a different due date is stated on the invoice. If any monthly invoice remains unpaid for more than fourteen (14) days after notice, Provider may pause hosted services until the account is current. The one-time project fee is due according to the payment schedule selected in Section 01.
          </p>
        </Section>

        <Section number="07" title="Cancellation & handoff">
          <p>
            Cancellation of ongoing services must be made in writing. Written cancellation incurs no additional charges, but <strong className="text-black">no credit will be given for remaining prepaid time</strong> in the then-current billing period.
          </p>
          <p>
            Upon cancellation (or on Client&apos;s written request), hosted websites and domain credentials/control will be made available as requested within no more than <strong className="text-black">two (2) business weeks</strong>. Client is responsible for arranging successor hosting and DNS before the end of that window if uninterrupted uptime is required.
          </p>
        </Section>

        <Section number="08" title="Ownership, content & acceptance">
          <p>
            Upon full payment of the project fee, Client owns the custom website design and content produced for Client under this Agreement, including the delivered source files. Provider retains ownership of pre-existing tools, frameworks, libraries, and generic components used to build the site, and grants Client a perpetual license to use those as embodied in the delivered site.
          </p>
          <p>
            Client is responsible for providing accurate business information, logos, photos, and copy, and for confirming Client has rights to use all materials supplied to Provider. Client remains responsible for the legality of its business content and offers.
          </p>
          <p>
            Client will review the delivered refresh and confirm acceptance in writing (email is sufficient). If Client does not provide written feedback within seven (7) days of delivery notice, the site is deemed accepted. Minor post-acceptance defect fixes that are clearly Provider errors will be corrected at no charge for fourteen (14) days after acceptance; new requests are Additional Work.
          </p>
        </Section>

        <Section number="09" title="Limitation of liability">
          <p>
            To the maximum extent permitted by law, Provider&apos;s total liability under this Agreement is limited to the fees Client paid to Provider in the three (3) months preceding the claim. Provider is not liable for indirect, incidental, special, or consequential damages, including lost profits, lost business, or data loss, except to the extent caused by Provider&apos;s willful misconduct.
          </p>
          <p>
            Provider is an independent contractor. Nothing in this Agreement creates a partnership, employment, or joint venture relationship.
          </p>
        </Section>

        <Section number="10" title="Governing law">
          <p>
            This Agreement is governed by the laws of <strong className="text-black">Tennessee</strong>, without regard to conflict-of-law rules. The parties will first attempt in good faith to resolve disputes informally before pursuing formal remedies.
          </p>
        </Section>

        <Section number="11" title="Entire agreement">
          <p>
            This document, including the checked options above, is the entire agreement between the parties for the website refresh and the selected ongoing services. Changes must be agreed in writing (email is sufficient). If any provision is found unenforceable, the remaining provisions continue in effect.
          </p>
        </Section>
      </div>

      <div className="mt-6 grid gap-6 border-t border-neutral-300 pt-5 sm:grid-cols-2">
        <div>
          <p className="font-label-tech text-[10px] leading-none tracking-wide text-neutral-600 uppercase">Provider</p>
          <p className="mt-3 font-body-sm text-body-sm text-neutral-800 leading-relaxed">
            Marking this contract ready on the portal is the Provider sign-off. <Fill>{contract.provider_name}</Fill>
          </p>
        </div>
        <div>
          <p className="font-label-tech text-[10px] leading-none tracking-wide text-neutral-600 uppercase">Client</p>
          <p className="mt-3 font-body-sm text-body-sm text-neutral-800 leading-relaxed">
            Electronic acceptance on the portal is the signing method. The Client types their name and checks the acceptance box. The typed name and checkbox are the Client&apos;s signature. <Fill>{clientSign}</Fill>
          </p>
          {contract.accepted_name && (
            <p className="mt-3 font-body-sm text-body-sm text-black">
              Accepted by <Fill>{contract.accepted_name}</Fill>
              {contract.accepted_at ? <> on <Fill>{formatAcceptedAt(contract.accepted_at)}</Fill></> : ''}
            </p>
          )}
        </div>
      </div>
      <p className="mt-5 text-center font-body-sm text-body-sm text-neutral-800">
        By signing, each party confirms they have read this Agreement, selected the checked preferences above, and agree to its terms. Electronic acceptance on the portal is the signing method. The Client&apos;s typed name and checkbox are the Client&apos;s signature.
      </p>
    </article>
  )
}

export function ContractTable({
  contracts,
  empty,
  viewHref,
}: {
  contracts: Contract[]
  empty: string
  viewHref: (contract: Contract) => string
}) {
  if (contracts.length === 0) {
    return <p className="font-body-sm text-body-sm text-on-surface-variant">{empty}</p>
  }
  return (
    <div className="overflow-x-auto border border-outline-variant/40 rounded">
      <table className="w-full text-left">
        <thead className="bg-surface-container-low">
          <tr className="font-label-tech text-[10px] uppercase tracking-wide text-on-surface-variant">
            <th className="px-2 py-1.5 font-medium">Contract</th>
            <th className="hidden sm:table-cell px-2 py-1.5 font-medium">Effective</th>
            <th className="hidden sm:table-cell px-2 py-1.5 font-medium">End</th>
            <th className="px-2 py-1.5 font-medium">Status</th>
            <th className="px-2 py-1.5 font-medium"> </th>
          </tr>
        </thead>
        <tbody>
          {contracts.map((contract) => (
            <tr key={contract.id} className="border-t border-outline-variant/30">
              <td className="px-2 py-1.5 font-body-sm text-body-sm text-on-surface">{contract.template_name}</td>
              <td className="hidden sm:table-cell px-2 py-1.5 font-body-sm text-body-sm text-on-surface-variant whitespace-nowrap">{formatIsoDate(contract.effective_date)}</td>
              <td className="hidden sm:table-cell px-2 py-1.5 font-body-sm text-body-sm text-on-surface-variant whitespace-nowrap">{formatIsoDate(contract.end_date)}</td>
              <td className="px-2 py-1.5 font-label-tech text-label-tech text-primary-fixed-dim">
                <PortalLineStatus label={contractStatusLabel(contract.display_status)} complete={contract.display_status === 'active'} />
              </td>
              <td className="px-2 py-1.5">
                <Link to={viewHref(contract)} className="font-label-tech text-label-tech text-on-surface-variant hover:text-primary-fixed-dim">
                  View
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function ContractForm({
  draft,
  saving,
  error,
  submitLabel,
  onChange,
  onSubmit,
}: {
  draft: ContractDraft
  saving: boolean
  error: string | null
  submitLabel: string
  onChange: (next: ContractDraft) => void
  onSubmit: (draft: ContractDraft) => Promise<void>
}) {
  const [formError, setFormError] = useState<string | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (saving) return
    setFormError(null)
    if (!draft.hosting) {
      setFormError('Choose a hosting option.')
      return
    }
    if (!draft.domain) {
      setFormError('Choose a domain management option.')
      return
    }
    if (!draft.effective_date || !draft.end_date) {
      setFormError('Enter the effective date and end date.')
      return
    }
    await onSubmit(draft)
  }

  return (
    <form className="border border-outline-variant/40 rounded p-space-sm flex flex-col gap-space-sm" onSubmit={(event) => void submit(event)}>
      {(formError ?? error) && <p className="font-body-sm text-body-sm text-on-surface-variant" role="alert">{formError ?? error}</p>}
      <p className="font-body-sm text-body-sm text-on-surface-variant">Template: {WEBSITE_TEMPLATE.name}. Governing law is Tennessee.</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-space-sm">
        <div className="flex flex-col gap-1">
          <label className={labelClass} htmlFor="contract-provider">Provider (you)</label>
          <input id="contract-provider" required value={draft.provider_name} onChange={(event) => onChange({ ...draft, provider_name: event.target.value })} maxLength={120} className={fieldClass} />
        </div>
        <div className="flex flex-col gap-1">
          <label className={labelClass} htmlFor="contract-provider-email">Provider email</label>
          <input id="contract-provider-email" required type="email" value={draft.provider_email} onChange={(event) => onChange({ ...draft, provider_email: event.target.value })} maxLength={254} className={fieldClass} />
        </div>
        <div className="flex flex-col gap-1">
          <label className={labelClass} htmlFor="contract-contact">Client contact name</label>
          <input id="contract-contact" required value={draft.contact_name} onChange={(event) => onChange({ ...draft, contact_name: event.target.value })} maxLength={120} className={fieldClass} />
        </div>
        <div className="flex flex-col gap-1">
          <label className={labelClass} htmlFor="contract-company">Client business name</label>
          <input id="contract-company" required value={draft.company_name} onChange={(event) => onChange({ ...draft, company_name: event.target.value })} maxLength={120} className={fieldClass} />
        </div>
        <div className="flex flex-col gap-1">
          <label className={labelClass} htmlFor="contract-email">Client email</label>
          <input id="contract-email" required type="email" value={draft.contact_email} onChange={(event) => onChange({ ...draft, contact_email: event.target.value })} maxLength={254} className={fieldClass} />
        </div>
        <div className="flex flex-col gap-1">
          <label className={labelClass} htmlFor="contract-effective">Effective date</label>
          <input id="contract-effective" required type="date" value={draft.effective_date} onChange={(event) => onChange({ ...draft, effective_date: event.target.value })} className={fieldClass} />
        </div>
        <div className="flex flex-col gap-1">
          <label className={labelClass} htmlFor="contract-end">End date</label>
          <input id="contract-end" required type="date" value={draft.end_date} onChange={(event) => onChange({ ...draft, end_date: event.target.value })} className={fieldClass} />
        </div>
      </div>
      <fieldset className="flex flex-col gap-1.5">
        <legend className={labelClass}>Hosting</legend>
        <label className="flex items-start gap-2 font-body-sm text-body-sm text-on-surface">
          <input type="radio" name="hosting" checked={draft.hosting === 'self'} onChange={() => onChange({ ...draft, hosting: 'self' })} />
          Self-hosted — No extra charge from Provider
        </label>
        <label className="flex items-start gap-2 font-body-sm text-body-sm text-on-surface">
          <input type="radio" name="hosting" checked={draft.hosting === 'provider'} onChange={() => onChange({ ...draft, hosting: 'provider' })} />
          Hosted by Provider — {formatUsd(Math.round(Number(draft.hosting_rate || '0') * 100) || WEBSITE_TEMPLATE.hosting_cents)} / month
        </label>
      </fieldset>
      <fieldset className="flex flex-col gap-1.5">
        <legend className={labelClass}>Domain management</legend>
        <label className="flex items-start gap-2 font-body-sm text-body-sm text-on-surface">
          <input type="radio" name="domain" checked={draft.domain === 'self'} onChange={() => onChange({ ...draft, domain: 'self' })} />
          Self-managed — No additional charge from Provider
        </label>
        <label className="flex items-start gap-2 font-body-sm text-body-sm text-on-surface">
          <input type="radio" name="domain" checked={draft.domain === 'managed'} onChange={() => onChange({ ...draft, domain: 'managed' })} />
          Managed by Provider — {formatUsd(Math.round(Number(draft.domain_rate || '0') * 100) || WEBSITE_TEMPLATE.domain_cents)} / month + domain renewal costs
        </label>
      </fieldset>
      <fieldset className="flex flex-col gap-1.5">
        <legend className={labelClass}>Project fee payment (check one)</legend>
        {([
          ['upfront', '100% due on signing'],
          ['on_delivery', '100% due on delivery'],
          ['split', '50% on signing / 50% on delivery'],
        ] as const).map(([value, label]) => (
          <label key={value} className="flex items-start gap-2 font-body-sm text-body-sm text-on-surface">
            <input type="radio" name="project-payment" checked={draft.project_payment === value} onChange={() => onChange({ ...draft, project_payment: value })} />
            {label}
          </label>
        ))}
      </fieldset>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-space-sm">
        <div className="flex flex-col gap-1">
          <label className={labelClass} htmlFor="contract-refresh">Project fee</label>
          <input id="contract-refresh" required inputMode="decimal" value={draft.refresh} onChange={(event) => onChange({ ...draft, refresh: event.target.value })} className={fieldClass} />
        </div>
        <div className="flex flex-col gap-1">
          <label className={labelClass} htmlFor="contract-hosting-rate">Hosting / month</label>
          <input id="contract-hosting-rate" required inputMode="decimal" value={draft.hosting_rate} onChange={(event) => onChange({ ...draft, hosting_rate: event.target.value })} className={fieldClass} />
        </div>
        <div className="flex flex-col gap-1">
          <label className={labelClass} htmlFor="contract-domain-rate">Domain management / month</label>
          <input id="contract-domain-rate" required inputMode="decimal" value={draft.domain_rate} onChange={(event) => onChange({ ...draft, domain_rate: event.target.value })} className={fieldClass} />
        </div>
        <div className="flex flex-col gap-1">
          <label className={labelClass} htmlFor="contract-hourly">Additional work / hour</label>
          <input id="contract-hourly" required inputMode="decimal" value={draft.hourly} onChange={(event) => onChange({ ...draft, hourly: event.target.value })} className={fieldClass} />
        </div>
      </div>
      <button type="submit" disabled={saving} className={`${buttonClass} self-start`}>
        {saving ? 'Saving...' : submitLabel}
      </button>
    </form>
  )
}

export function ContractAcceptForm({
  saving,
  error,
  onAccept,
}: {
  saving: boolean
  error: string | null
  onAccept: (name: string) => Promise<void>
}) {
  const [name, setName] = useState('')
  const [accepted, setAccepted] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (saving) return
    setFormError(null)
    const typed = name.trim()
    if (!typed) {
      setFormError('Type your name to accept this contract.')
      return
    }
    if (!accepted) {
      setFormError('Check the box to accept this contract.')
      return
    }
    await onAccept(typed)
  }

  return (
    <form className="contract-accept border border-neutral-300 rounded p-space-sm flex flex-col gap-space-sm bg-white text-black print:hidden" onSubmit={(event) => void submit(event)}>
      {(formError ?? error) && <p className="font-body-sm text-body-sm text-neutral-800" role="alert">{formError ?? error}</p>}
      <p className="font-body-sm text-body-sm text-neutral-800">Electronic acceptance on the portal is the signing method. Type your name and check the box. That typed name and checkbox are your signature.</p>
      <div className="flex flex-col gap-1">
        <label className="font-label-tech text-[10px] leading-none tracking-wide text-neutral-600 uppercase" htmlFor="contract-accept-name">Typed name</label>
        <input id="contract-accept-name" required value={name} onChange={(event) => setName(event.target.value)} maxLength={120} autoComplete="name" className="contract-accept-name w-full px-2.5 py-1.5 rounded font-body-sm text-body-sm text-black focus:outline-hidden focus:ring-2 focus:ring-neutral-800" />
      </div>
      <label className="flex items-start gap-2 font-body-sm text-body-sm text-black">
        <input type="checkbox" checked={accepted} onChange={(event) => setAccepted(event.target.checked)} />
        I accept this agreement. My typed name and this checkbox are my signature.
      </label>
      <button type="submit" disabled={saving} className="px-3 py-1.5 rounded bg-neutral-900 text-white font-label-tech text-label-tech hover:bg-black transition-all disabled:opacity-70 self-start">
        {saving ? 'Saving...' : 'Accept contract'}
      </button>
    </form>
  )
}

export function ContractPrintBar({ onPrint }: { onPrint: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-space-sm print:hidden">
      <button type="button" className={buttonClass} onClick={onPrint}>Print</button>
    </div>
  )
}

export { ghostClass as contractGhostClass, buttonClass as contractButtonClass }
