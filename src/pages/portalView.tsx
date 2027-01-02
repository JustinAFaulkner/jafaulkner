import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  ContractAcceptForm,
  ContractDocument,
  ContractForm,
  ContractPrintBar,
  ContractTable,
  PortalLineStatus,
  draftFromAccount as contractDraftFromAccount,
  draftFromContract,
  type Contract,
  type ContractDraft,
} from './contractDocument'

export type Role = 'admin' | 'client'

export type InvoiceLine = {
  description: string
  quantity: number
  amount: number
  unit_amount?: number
}

export type Invoice = {
  id: string
  number: string | null
  status: string
  currency: string
  total: number
  amount_due: number
  due_date: number | null
  created: number
  days_until_due?: number
  memo?: string
  hosted_url: string | null
  pdf_url: string | null
  customer_name: string | null
  lines: InvoiceLine[]
  contract?: boolean
}

export type QuotaPeriod = {
  used: number
  sent: number
  received: number
  limit: number | null
  remaining: number | null
  resets_at: string | null
}

export type EmailQuota = {
  daily: QuotaPeriod
  monthly: QuotaPeriod
}

export type AccountStatus = 'active' | 'inactive'
export type AccountBalance = 'paid' | 'unpaid'

export type Account = {
  id: number
  company_name: string
  contact_name: string
  contact_email: string
  invoice_email: string
  status: AccountStatus
  balance: AccountBalance
}

export type AccountDraft = {
  company_name: string
  contact_name: string
  contact_email: string
  invoice_email: string
}

export type InvoiceDraft = {
  account_id: number
  memo: string
  days_until_due: number
  lines: { description: string; quantity: number; amount: string }[]
}

export type AccountFilter = 'active' | 'inactive' | 'all'

export type AdminView =
  | { kind: 'home' }
  | { kind: 'new-customer' }
  | { kind: 'company'; id: number }
  | { kind: 'new-invoice'; accountId: number | null; copyId: string | null }
  | { kind: 'new-contract'; accountId: number }
  | { kind: 'contract'; accountId: number; contractId: number }
  | { kind: 'print-contracts'; accountId: number }

export type ClientView =
  | { kind: 'home' }
  | { kind: 'contract'; contractId: number }

type DraftLine = {
  description: string
  quantity: string
  amount: string
}

export type ContractInvoiceLine = {
  key: string
  description: string
  quantity: number
  amount: string
}

const fieldClass =
  'w-full bg-surface-container-lowest text-on-surface px-2.5 py-1.5 rounded font-body-sm text-body-sm focus:outline-hidden focus:ring-2 focus:ring-primary focus:bg-surface transition-all placeholder:text-outline/60'
const labelClass = 'font-label-tech text-[10px] leading-none tracking-wide text-on-surface-variant uppercase'
const buttonClass =
  'px-3 py-1.5 rounded bg-surface-container-highest text-on-surface font-label-tech text-label-tech hover:bg-primary hover:text-on-primary transition-all disabled:opacity-70'
const ghostClass = 'font-label-tech text-label-tech text-on-surface-variant hover:text-primary-fixed-dim transition-colors'
const iconButtonClass =
  'inline-flex h-7 w-7 items-center justify-center rounded text-on-surface-variant hover:bg-surface-container-high hover:text-primary-fixed-dim transition-colors'

function emptyLine(): DraftLine {
  return { description: '', quantity: '1', amount: '' }
}

function stripeHref(url: string | null): string | null {
  if (!url) return null
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:') return null
    const host = parsed.hostname.toLowerCase()
    if (host !== 'stripe.com' && !host.endsWith('.stripe.com')) return null
    return parsed.toString()
  } catch {
    return null
  }
}

function formatMoney(cents: number, currency: string): string {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency.toUpperCase(),
    }).format(cents / 100)
  } catch {
    return (cents / 100).toFixed(2)
  }
}

function formatDate(unix: number | null): string {
  if (unix === null) return '—'
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(unix * 1000))
}

function formatReset(iso: string | null): string | null {
  if (!iso) return null
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC',
    timeZoneName: 'short',
  }).format(date)
}

function statusLabel(status: string): string {
  if (status === 'open') return 'Due'
  if (status === 'paid') return 'Paid'
  if (status === 'draft') return 'Draft'
  if (status === 'void') return 'Void'
  if (status === 'uncollectible') return 'Uncollectible'
  return 'Invoice'
}

function invoiceOverdue(invoice: Invoice, now = Math.floor(Date.now() / 1000)): boolean {
  return invoice.status === 'open' && invoice.amount_due > 0 && invoice.due_date !== null && invoice.due_date < now
}

function invoiceStatusLabel(invoice: Invoice): string {
  return invoiceOverdue(invoice) ? 'Overdue' : statusLabel(invoice.status)
}

export function accountBalance(invoices: Invoice[]): AccountBalance {
  return invoices.some((invoice) => invoice.amount_due > 0 && invoice.status !== 'paid' && invoice.status !== 'void' && invoice.status !== 'draft')
    ? 'unpaid'
    : 'paid'
}

function balanceLabel(balance: AccountBalance): string {
  return balance === 'unpaid' ? 'Unpaid' : 'Paid'
}

export function adminViewFromPath(pathname: string, base: string, search = ''): AdminView {
  const rest = pathname.startsWith(base) ? pathname.slice(base.length).replace(/\/+$/, '') : ''
  if (rest === '/accounts/new') return { kind: 'new-customer' }
  if (rest === '/invoices/new') {
    const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search)
    const accountId = Number(params.get('account'))
    const copyId = params.get('copy') ?? ''
    return {
      kind: 'new-invoice',
      accountId: Number.isInteger(accountId) && accountId > 0 ? accountId : null,
      copyId: /^in_[A-Za-z0-9]+$/.test(copyId) ? copyId : null,
    }
  }
  const printMatch = /^\/accounts\/([1-9][0-9]{0,9})\/contracts\/print$/.exec(rest)
  if (printMatch) return { kind: 'print-contracts', accountId: Number(printMatch[1]) }
  const newContract = /^\/accounts\/([1-9][0-9]{0,9})\/contracts\/new$/.exec(rest)
  if (newContract) return { kind: 'new-contract', accountId: Number(newContract[1]) }
  const contractMatch = /^\/accounts\/([1-9][0-9]{0,9})\/contracts\/([1-9][0-9]{0,9})$/.exec(rest)
  if (contractMatch) return { kind: 'contract', accountId: Number(contractMatch[1]), contractId: Number(contractMatch[2]) }
  const match = /^\/accounts\/([1-9][0-9]{0,9})$/.exec(rest)
  if (match) return { kind: 'company', id: Number(match[1]) }
  return { kind: 'home' }
}

export function clientViewFromPath(pathname: string, base: string): ClientView {
  const rest = pathname.startsWith(base) ? pathname.slice(base.length).replace(/\/+$/, '') : ''
  const match = /^\/contracts\/([1-9][0-9]{0,9})$/.exec(rest)
  if (match) return { kind: 'contract', contractId: Number(match[1]) }
  return { kind: 'home' }
}

function ViewIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="2.6" />
    </svg>
  )
}

function EditIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M4 20h4.2L19.4 8.8a1.8 1.8 0 0 0 0-2.5l-1.7-1.7a1.8 1.8 0 0 0-2.5 0L4 15.8V20Z" />
      <path d="M13.2 6.4 17.6 10.8" />
    </svg>
  )
}

function QuotaMeter({ label, period }: { label: string; period: QuotaPeriod }) {
  const reset = formatReset(period.resets_at)
  const capped = period.limit !== null && period.limit > 0
  const width = capped ? Math.min(100, (period.used / period.limit!) * 100) : 0
  const count = capped
    ? `${period.used.toLocaleString('en-US')}/${period.limit!.toLocaleString('en-US')}`
    : period.used.toLocaleString('en-US')
  return (
    <>
      <span>{label}</span>
      <span className="tabular-nums">{count}</span>
      {capped ? (
        <span
          className="block h-px w-full bg-outline/30"
          role="meter"
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={period.limit!}
          aria-valuenow={Math.min(period.used, period.limit!)}
        >
          <span className="block h-px bg-on-surface-variant" style={{ width: `${width}%` }} />
        </span>
      ) : (
        <span />
      )}
      {reset ? <span className="text-outline">Resets {reset}</span> : <span />}
    </>
  )
}

export function PortalShell({
  variant,
  dense = false,
  children,
}: {
  variant: string
  dense?: boolean
  children: ReactNode
}) {
  return (
    <div className="flex flex-col w-full">
      <div className={`relative w-full max-w-[1280px] mx-auto px-margin-mobile md:px-margin overflow-hidden ${dense ? 'pt-space-sm md:pt-space-md pb-16' : 'pt-space-md md:pt-space-xl pb-24'}`}>
        <div className="absolute top-12 left-1/4 w-96 h-96 rounded-full bg-primary/10 blur-[120px] pointer-events-none -z-10"></div>
        {dense ? (
          <header className="flex flex-wrap items-baseline justify-between gap-space-sm mb-space-md">
            <div className="flex items-center gap-2 font-label-tech text-label-tech text-on-surface-variant">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true"></span>
              <span>Client portal</span>
              <span className="text-outline">//</span>
              <span>{variant}</span>
            </div>
            <h1 className="sr-only">Client portal</h1>
          </header>
        ) : (
          <header className="flex flex-col items-start gap-space-sm max-w-3xl mb-space-xl">
            <div className="flex items-center gap-2 font-label-tech text-label-tech text-on-surface-variant">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true"></span>
              <span>Client portal</span>
              <span className="text-outline">//</span>
              <span>{variant}</span>
            </div>
            <h1 className="font-display-hero text-headline-lg-mobile md:text-display-hero text-on-surface tracking-tight mt-space-xs">
              Client <span className="bg-gradient-to-r from-primary via-secondary to-tertiary-fixed text-transparent bg-clip-text">portal</span>
            </h1>
            <p className="font-body-lg text-body-md md:text-body-lg text-on-surface-variant max-w-2xl leading-relaxed">
              Work contracts and invoices.
            </p>
          </header>
        )}
        {children}
      </div>
    </div>
  )
}

function emptyAccountDraft(): AccountDraft {
  return { company_name: '', contact_name: '', contact_email: '', invoice_email: '' }
}

function draftFromAccount(account: Account): AccountDraft {
  return {
    company_name: account.company_name,
    contact_name: account.contact_name,
    contact_email: account.contact_email,
    invoice_email: account.invoice_email === account.contact_email ? '' : account.invoice_email,
  }
}

function AccountFields({
  draft,
  onChange,
  idPrefix,
}: {
  draft: AccountDraft
  onChange: (next: AccountDraft) => void
  idPrefix: string
}) {
  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-space-sm">
        <div className="flex flex-col gap-1">
          <label className={labelClass} htmlFor={`${idPrefix}-company`}>Company name</label>
          <input id={`${idPrefix}-company`} required value={draft.company_name} onChange={(event) => onChange({ ...draft, company_name: event.target.value })} autoComplete="organization" maxLength={120} className={fieldClass} />
        </div>
        <div className="flex flex-col gap-1">
          <label className={labelClass} htmlFor={`${idPrefix}-contact`}>Main contact name</label>
          <input id={`${idPrefix}-contact`} required value={draft.contact_name} onChange={(event) => onChange({ ...draft, contact_name: event.target.value })} autoComplete="name" maxLength={120} className={fieldClass} />
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-space-sm">
        <div className="flex flex-col gap-1">
          <label className={labelClass} htmlFor={`${idPrefix}-signin`}>Main contact email</label>
          <input id={`${idPrefix}-signin`} required type="email" inputMode="email" autoComplete="email" value={draft.contact_email} onChange={(event) => onChange({ ...draft, contact_email: event.target.value })} maxLength={254} className={fieldClass} />
        </div>
        <div className="flex flex-col gap-1">
          <label className={labelClass} htmlFor={`${idPrefix}-invoice`}>Invoice email</label>
          <input id={`${idPrefix}-invoice`} type="email" inputMode="email" autoComplete="email" value={draft.invoice_email} onChange={(event) => onChange({ ...draft, invoice_email: event.target.value })} maxLength={254} placeholder="Same as main contact email" className={fieldClass} />
        </div>
      </div>
    </>
  )
}

function InvoiceLinks({ invoice, role }: { invoice: Invoice; role: Role }) {
  const pay = invoice.status === 'open' ? stripeHref(invoice.hosted_url) : null
  const view = stripeHref(invoice.hosted_url)
  const pdf = stripeHref(invoice.pdf_url)
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1">
      {pay && (
        <a className="font-label-tech text-label-tech text-primary-fixed-dim hover:text-primary-fixed" href={pay} rel="noreferrer" target="_blank">
          {role === 'client' ? 'Pay' : 'Open'}
        </a>
      )}
      {!pay && view && (
        <a className="font-label-tech text-label-tech text-on-surface-variant hover:text-primary-fixed-dim" href={view} rel="noreferrer" target="_blank">
          View
        </a>
      )}
      {pdf && (
        <a className="font-label-tech text-label-tech text-on-surface-variant hover:text-primary-fixed-dim" href={pdf} rel="noreferrer" target="_blank">
          PDF
        </a>
      )}
    </div>
  )
}

function invoiceCopyId(id: string): boolean {
  return /^in_[A-Za-z0-9]+$/.test(id)
}

function dollarsFromCents(cents: number): string {
  return (cents / 100).toFixed(2)
}

function unitCents(line: InvoiceLine): number | null {
  if (typeof line.unit_amount === 'number' && Number.isInteger(line.unit_amount)) return line.unit_amount
  const quantity = line.quantity > 0 ? line.quantity : 1
  if (quantity === 1) return line.amount
  if (line.amount % quantity === 0) return line.amount / quantity
  return null
}

function draftLinesFromInvoice(invoice: Invoice): DraftLine[] {
  const lines = invoice.lines.slice(0, 20).map((line) => {
    const unit = unitCents(line)
    return {
      description: line.description,
      quantity: String(line.quantity > 0 ? line.quantity : 1),
      amount: unit === null ? '' : dollarsFromCents(unit),
    }
  })
  return lines.length > 0 ? lines : [emptyLine()]
}

function InvoiceTable({
  invoices,
  role,
  showCompany = role === 'admin',
  copyHref,
}: {
  invoices: Invoice[]
  role: Role
  showCompany?: boolean
  copyHref?: (invoice: Invoice) => string | null
}) {
  if (invoices.length === 0) {
    return <p className="font-body-sm text-body-sm text-on-surface-variant">No invoices yet.</p>
  }
  return (
    <div className="overflow-x-auto border border-outline-variant/40 rounded">
      <table className="w-full text-left">
        <thead className="bg-surface-container-low">
          <tr className="font-label-tech text-[10px] uppercase tracking-wide text-on-surface-variant">
            <th className="px-2 py-1.5 font-medium">Invoice</th>
            {showCompany && <th className="hidden sm:table-cell px-2 py-1.5 font-medium">Company</th>}
            <th className="px-2 py-1.5 font-medium">Amount</th>
            <th className="px-2 py-1.5 font-medium">Status</th>
            <th className="hidden md:table-cell px-2 py-1.5 font-medium">Due</th>
            <th className="px-2 py-1.5 font-medium"> </th>
          </tr>
        </thead>
        <tbody>
          {invoices.map((invoice) => (
            <tr key={invoice.id} className="border-t border-outline-variant/30">
              <td className="px-2 py-1.5 font-body-sm text-body-sm text-on-surface whitespace-nowrap">{invoice.number ?? 'Invoice'}</td>
              {showCompany && (
                <td className="hidden sm:table-cell px-2 py-1.5 font-body-sm text-body-sm text-on-surface-variant">{invoice.customer_name ?? '—'}</td>
              )}
              <td className="px-2 py-1.5 font-body-sm text-body-sm text-on-surface tabular-nums whitespace-nowrap">{formatMoney(invoice.total, invoice.currency)}</td>
              <td className="px-2 py-1.5 font-label-tech text-label-tech text-primary-fixed-dim">
                <PortalLineStatus
                  label={invoiceStatusLabel(invoice)}
                  complete={invoice.status === 'paid'}
                  overdue={invoiceOverdue(invoice)}
                />
              </td>
              <td className="hidden md:table-cell px-2 py-1.5 font-body-sm text-body-sm text-on-surface-variant whitespace-nowrap">{formatDate(invoice.due_date)}</td>
              <td className="px-2 py-1.5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <InvoiceLinks invoice={invoice} role={role} />
                  {copyHref && invoiceCopyId(invoice.id) && copyHref(invoice) && (
                    <Link to={copyHref(invoice)!} className="font-label-tech text-label-tech text-on-surface-variant hover:text-primary-fixed-dim">
                      Copy
                    </Link>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function SessionBar({
  role,
  accountEmail,
  quota,
  quotaNote,
  onSignOut,
}: {
  role: Role
  accountEmail: string
  quota: EmailQuota | null
  quotaNote: string | null
  onSignOut: () => void
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center justify-between gap-space-sm">
        <p className="font-label-tech text-label-tech text-on-surface-variant">
          Signed in as {accountEmail}{role === 'admin' ? ' · Admin' : ''}
        </p>
        <button type="button" onClick={onSignOut} className={ghostClass}>
          Sign out
        </button>
      </div>
      {role === 'admin' && quota && (
        <div className="grid w-max max-w-full grid-cols-[auto_auto_3rem_auto] items-center gap-x-2 gap-y-1 font-label-tech text-[10px] leading-none tracking-wide text-on-surface-variant whitespace-nowrap">
          <QuotaMeter label="Daily" period={quota.daily} />
          <QuotaMeter label="Monthly" period={quota.monthly} />
        </div>
      )}
      {role === 'admin' && !quota && quotaNote && (
        <p className="font-label-tech text-label-tech text-on-surface-variant">{quotaNote}</p>
      )}
    </div>
  )
}

export function ClientDashboard({
  accountEmail,
  invoices,
  contracts,
  truncated,
  error,
  basePath,
  onSignOut,
}: {
  accountEmail: string
  invoices: Invoice[]
  contracts: Contract[]
  truncated: boolean
  error: string | null
  basePath: string
  onSignOut: () => void
}) {
  return (
    <div className="flex flex-col gap-space-md">
      <SessionBar role="client" accountEmail={accountEmail} quota={null} quotaNote={null} onSignOut={onSignOut} />
      {error && <p className="font-body-sm text-body-sm text-on-surface-variant" role="alert">{error}</p>}
      <section className="flex flex-col gap-1.5">
        <h2 className="font-label-tech text-label-tech text-on-surface-variant uppercase">Contracts</h2>
        <ContractTable contracts={contracts} empty="No contracts yet." viewHref={(contract) => `${basePath}/contracts/${contract.id}`} />
      </section>
      <section className="flex flex-col gap-1.5">
        <h2 className="font-label-tech text-label-tech text-on-surface-variant uppercase">Invoices</h2>
        <InvoiceTable invoices={invoices} role="client" />
        {truncated && (
          <p className="font-body-sm text-body-sm text-on-surface-variant">Showing the latest invoices.</p>
        )}
      </section>
    </div>
  )
}

export function AdminHome({
  accountEmail,
  accounts,
  quota,
  quotaNote,
  error,
  notice,
  basePath,
  onSignOut,
}: {
  accountEmail: string
  accounts: Account[]
  quota: EmailQuota | null
  quotaNote: string | null
  error: string | null
  notice: string | null
  basePath: string
  onSignOut: () => void
}) {
  const [accountFilter, setAccountFilter] = useState<AccountFilter>('active')
  const visibleAccounts = accounts.filter((account) => accountFilter === 'all' || account.status === accountFilter)

  return (
    <div className="flex flex-col gap-space-md">
      <SessionBar role="admin" accountEmail={accountEmail} quota={quota} quotaNote={quotaNote} onSignOut={onSignOut} />
      <div className="flex flex-wrap items-center justify-between gap-space-sm">
        <div className="flex flex-wrap gap-space-sm">
          {(['active', 'inactive', 'all'] as AccountFilter[]).map((filter) => (
            <button
              key={filter}
              type="button"
              onClick={() => setAccountFilter(filter)}
              className={`font-label-tech text-label-tech transition-colors ${accountFilter === filter ? 'text-on-surface' : 'text-on-surface-variant hover:text-primary-fixed-dim'}`}
            >
              {filter === 'active' ? 'Active' : filter === 'inactive' ? 'Inactive' : 'All'}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to={`${basePath}/accounts/new`} className={buttonClass}>New customer</Link>
          <Link to={`${basePath}/invoices/new`} className={buttonClass}>New invoice</Link>
        </div>
      </div>
      {error && <p className="font-body-sm text-body-sm text-on-surface-variant" role="alert">{error}</p>}
      {notice && <p className="font-body-sm text-body-sm text-tertiary" role="status">{notice}</p>}
      {visibleAccounts.length === 0 ? (
        <p className="font-body-sm text-body-sm text-on-surface-variant">
          {accountFilter === 'inactive' ? 'No inactive accounts.' : accountFilter === 'all' ? 'No accounts yet.' : 'No active accounts.'}
        </p>
      ) : (
        <div className="overflow-x-auto border border-outline-variant/40 rounded">
          <table className="w-full text-left">
            <thead className="bg-surface-container-low">
              <tr className="font-label-tech text-[10px] uppercase tracking-wide text-on-surface-variant">
                <th className="px-2 py-1.5 font-medium">Company</th>
                <th className="px-2 py-1.5 font-medium">Email</th>
                <th className="hidden sm:table-cell px-2 py-1.5 font-medium">Status</th>
                <th className="hidden sm:table-cell px-2 py-1.5 font-medium">Balance</th>
                <th className="px-2 py-1.5 font-medium w-16"> </th>
              </tr>
            </thead>
            <tbody>
              {visibleAccounts.map((account) => (
                <tr key={account.id} className="border-t border-outline-variant/30">
                  <td className="px-2 py-1.5 font-body-sm text-body-sm text-on-surface">
                    <div>{account.company_name}</div>
                    <div className="sm:hidden font-label-tech text-[10px] text-primary-fixed-dim">
                      {account.status === 'active' ? 'Active' : 'Inactive'}
                      {' · '}
                      {balanceLabel(account.balance)}
                    </div>
                  </td>
                  <td className="px-2 py-1.5 font-body-sm text-body-sm text-on-surface-variant break-all">{account.contact_email}</td>
                  <td className="hidden sm:table-cell px-2 py-1.5 font-label-tech text-label-tech text-primary-fixed-dim">{account.status === 'active' ? 'Active' : 'Inactive'}</td>
                  <td className={`hidden sm:table-cell px-2 py-1.5 font-label-tech text-label-tech ${account.balance === 'paid' ? 'portal-line-status-ok' : 'text-primary-fixed-dim'}`}>{balanceLabel(account.balance)}</td>
                  <td className="px-2 py-1.5">
                    <div className="flex items-center justify-end gap-0.5">
                      <Link to={`${basePath}/accounts/${account.id}`} aria-label={`View ${account.company_name}`} className={iconButtonClass}>
                        <ViewIcon />
                      </Link>
                      <Link to={`${basePath}/accounts/${account.id}`} aria-label={`Edit ${account.company_name}`} className={iconButtonClass}>
                        <EditIcon />
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

export function CompanyPage({
  account,
  invoices,
  contracts,
  invoicesError,
  loading = false,
  savingAccount,
  error,
  notice,
  basePath,
  onUpdateAccount,
  onSetAccountStatus,
}: {
  account: Account | null
  invoices: Invoice[]
  contracts: Contract[]
  invoicesError: string | null
  loading?: boolean
  savingAccount: boolean
  error: string | null
  notice: string | null
  basePath: string
  onUpdateAccount: (id: number, draft: AccountDraft) => Promise<boolean>
  onSetAccountStatus: (id: number, status: AccountStatus) => Promise<boolean>
}) {
  const [draft, setDraft] = useState<AccountDraft>(emptyAccountDraft)
  const [formError, setFormError] = useState<string | null>(null)

  useEffect(() => {
    if (account) setDraft(draftFromAccount(account))
  }, [account])

  async function submitEdit(event: FormEvent) {
    event.preventDefault()
    if (!account || savingAccount) return
    setFormError(null)
    await onUpdateAccount(account.id, {
      company_name: draft.company_name.trim(),
      contact_name: draft.contact_name.trim(),
      contact_email: draft.contact_email.trim(),
      invoice_email: draft.invoice_email.trim(),
    })
  }

  if (loading) {
    return <p className="font-label-tech text-label-tech text-outline">Loading...</p>
  }

  if (!account) {
    return (
      <div className="flex flex-col gap-space-sm">
        <Link to={basePath} className={ghostClass}>Back to accounts</Link>
        <p className="font-body-sm text-body-sm text-on-surface-variant">{invoicesError ?? error ?? 'That company is not available.'}</p>
      </div>
    )
  }

  const shownError = formError ?? error
  const recent = invoices.slice(0, 5)

  return (
    <div className="flex flex-col gap-space-md">
      <div className="flex flex-wrap items-center justify-between gap-space-sm">
        <Link to={basePath} className={ghostClass}>Back to accounts</Link>
        <div className="flex flex-wrap gap-2">
          {account.status === 'active' && (
            <>
              <Link to={`${basePath}/accounts/${account.id}/contracts/new`} className={buttonClass}>New contract</Link>
              <Link to={`${basePath}/invoices/new?account=${account.id}`} className={buttonClass}>New invoice</Link>
            </>
          )}
          {contracts.length > 0 && (
            <Link to={`${basePath}/accounts/${account.id}/contracts/print`} className={buttonClass}>Print contracts</Link>
          )}
        </div>
      </div>
      <div className="flex flex-wrap items-baseline justify-between gap-space-sm">
        <h2 className="font-headline-sm text-headline-sm text-on-surface">{account.company_name}</h2>
        <span className="font-label-tech text-label-tech text-primary-fixed-dim">{account.status === 'active' ? 'Active' : 'Inactive'}</span>
      </div>
      <p className="font-body-sm text-body-sm text-on-surface-variant">One sign-in email. Inactive accounts cannot sign in or receive a new invoice.</p>
      {shownError && <p className="font-body-sm text-body-sm text-on-surface-variant" role="alert">{shownError}</p>}
      {notice && <p className="font-body-sm text-body-sm text-tertiary" role="status">{notice}</p>}
      <form className="border border-outline-variant/40 rounded p-space-sm flex flex-col gap-space-sm" onSubmit={(event) => void submitEdit(event)}>
        <AccountFields draft={draft} onChange={setDraft} idPrefix={`company-${account.id}`} />
        <div className="flex flex-wrap items-center gap-space-sm">
          <button type="submit" disabled={savingAccount} className={buttonClass}>
            {savingAccount ? 'Saving...' : 'Save details'}
          </button>
          {account.status === 'active' ? (
            <button type="button" disabled={savingAccount} className={ghostClass} onClick={() => void onSetAccountStatus(account.id, 'inactive')}>
              Inactivate
            </button>
          ) : (
            <button type="button" disabled={savingAccount} className={ghostClass} onClick={() => void onSetAccountStatus(account.id, 'active')}>
              Reactivate
            </button>
          )}
        </div>
      </form>
      <section className="flex flex-col gap-1.5">
        <h3 className="font-label-tech text-label-tech text-on-surface-variant uppercase">Contracts</h3>
        <ContractTable
          contracts={contracts}
          empty="No contracts yet."
          viewHref={(contract) => `${basePath}/accounts/${account.id}/contracts/${contract.id}`}
        />
      </section>
      <section className="flex flex-col gap-1.5">
        <h3 className="font-label-tech text-label-tech text-on-surface-variant uppercase">Last 5 invoices</h3>
        {invoicesError ? (
          <p className="font-body-sm text-body-sm text-on-surface-variant" role="alert">{invoicesError}</p>
        ) : (
          <InvoiceTable
            invoices={recent}
            role="admin"
            showCompany={false}
            copyHref={account.status === 'active' ? (invoice) => `${basePath}/invoices/new?account=${account.id}&copy=${encodeURIComponent(invoice.id)}` : undefined}
          />
        )}
      </section>
    </div>
  )
}

export function NewCustomerForm({
  savingAccount,
  error,
  basePath,
  onCreateAccount,
}: {
  savingAccount: boolean
  error: string | null
  basePath: string
  onCreateAccount: (draft: AccountDraft) => Promise<Account | null>
}) {
  const [draft, setDraft] = useState<AccountDraft>(emptyAccountDraft)
  const [formError, setFormError] = useState<string | null>(null)

  async function submitAccount(event: FormEvent) {
    event.preventDefault()
    if (savingAccount) return
    setFormError(null)
    const created = await onCreateAccount({
      company_name: draft.company_name.trim(),
      contact_name: draft.contact_name.trim(),
      contact_email: draft.contact_email.trim(),
      invoice_email: draft.invoice_email.trim(),
    })
    if (!created) return
    setDraft(emptyAccountDraft())
  }

  return (
    <div className="flex flex-col gap-space-md max-w-3xl">
      <Link to={basePath} className={ghostClass}>Back to accounts</Link>
      <h2 className="font-headline-sm text-headline-sm text-on-surface">New customer</h2>
      <p className="font-body-sm text-body-sm text-on-surface-variant">Creates the Stripe customer. Leave the invoice email blank to use the main contact email. Each company has one sign-in email.</p>
      {(formError ?? error) && <p className="font-body-sm text-body-sm text-on-surface-variant" role="alert">{formError ?? error}</p>}
      <form className="border border-outline-variant/40 rounded p-space-sm flex flex-col gap-space-sm" onSubmit={(event) => void submitAccount(event)}>
        <AccountFields draft={draft} onChange={setDraft} idPrefix="account" />
        <button type="submit" disabled={savingAccount} className={`${buttonClass} self-start`}>
          {savingAccount ? 'Saving...' : 'Create customer'}
        </button>
      </form>
    </div>
  )
}

function lineIsEmpty(line: DraftLine): boolean {
  return line.description.trim() === '' && line.amount.trim() === ''
}

export function NewInvoiceForm({
  accounts,
  creating,
  error,
  notice,
  initialAccountId,
  copyInvoice = null,
  copyMissing = false,
  contractLines = [],
  contractLinesLoading = false,
  basePath,
  onAccountIdChange,
  onCreateInvoice,
}: {
  accounts: Account[]
  creating: boolean
  error: string | null
  notice: string | null
  initialAccountId: number | null
  copyInvoice?: Invoice | null
  copyMissing?: boolean
  contractLines?: ContractInvoiceLine[]
  contractLinesLoading?: boolean
  basePath: string
  onAccountIdChange?: (accountId: number | null) => void
  onCreateInvoice: (draft: InvoiceDraft) => Promise<boolean>
}) {
  const activeAccounts = accounts.filter((account) => account.status === 'active')
  const [accountId, setAccountId] = useState(initialAccountId ? String(initialAccountId) : '')
  const [memo, setMemo] = useState('')
  const [days, setDays] = useState('14')
  const [lines, setLines] = useState<DraftLine[]>([emptyLine()])
  const [formError, setFormError] = useState<string | null>(null)
  const [copiedFrom, setCopiedFrom] = useState<string | null>(null)

  useEffect(() => {
    if (initialAccountId) setAccountId(String(initialAccountId))
  }, [initialAccountId])

  useEffect(() => {
    const selected = Number(accountId)
    onAccountIdChange?.(Number.isInteger(selected) && selected > 0 ? selected : null)
  }, [accountId, onAccountIdChange])

  useEffect(() => {
    if (!copyInvoice) {
      setCopiedFrom(null)
      return
    }
    if (initialAccountId) setAccountId(String(initialAccountId))
    setMemo(copyInvoice.memo ?? '')
    const due = copyInvoice.days_until_due
    setDays(typeof due === 'number' && due >= 1 && due <= 90 ? String(due) : '14')
    setLines(draftLinesFromInvoice(copyInvoice))
    setCopiedFrom(copyInvoice.number ?? 'the source invoice')
  }, [copyInvoice, initialAccountId])

  function addContractLine(item: ContractInvoiceLine) {
    setLines((current) => {
      const next = { description: item.description, quantity: String(item.quantity), amount: item.amount }
      if (current.length === 1 && lineIsEmpty(current[0])) return [next]
      if (current.length >= 20) return current
      return [...current, next]
    })
  }

  async function submitInvoice(event: FormEvent) {
    event.preventDefault()
    if (creating) return
    setFormError(null)
    const selected = Number(accountId)
    if (!Number.isInteger(selected) || selected < 1) {
      setFormError('Choose an active account.')
      return
    }
    const due = Number(days)
    if (!Number.isInteger(due) || due < 1 || due > 90) {
      setFormError('Due date must be between 1 and 90 days.')
      return
    }
    const payloadLines = []
    for (const line of lines) {
      if (!/^\d+$/.test(line.quantity)) {
        setFormError('Check the line items and try again.')
        return
      }
      payloadLines.push({
        description: line.description.trim(),
        quantity: Number(line.quantity),
        amount: line.amount.trim(),
      })
    }
    const sent = await onCreateInvoice({
      account_id: selected,
      memo: memo.trim(),
      days_until_due: due,
      lines: payloadLines,
    })
    if (!sent) return
    setMemo('')
    setDays('14')
    setLines([emptyLine()])
    setCopiedFrom(null)
  }

  const selectedAccount = Number(accountId)

  return (
    <div className="flex flex-col gap-space-md max-w-3xl">
      <Link to={basePath} className={ghostClass}>Back to accounts</Link>
      <h2 className="font-headline-sm text-headline-sm text-on-surface">New invoice</h2>
      <p className="font-body-sm text-body-sm text-on-surface-variant">Stripe emails the account invoice address and hosts the payment page. Only an active account can receive a new invoice.</p>
      {copiedFrom && (
        <p className="font-body-sm text-body-sm text-on-surface-variant">Copied from {copiedFrom}. Edit the draft before sending. Nothing is sent until you send the invoice.</p>
      )}
      {copyMissing && <p className="font-body-sm text-body-sm text-on-surface-variant" role="alert">That invoice is not available to copy.</p>}
      {(formError ?? error) && <p className="font-body-sm text-body-sm text-on-surface-variant" role="alert">{formError ?? error}</p>}
      {notice && <p className="font-body-sm text-body-sm text-tertiary" role="status">{notice}</p>}
      <form className="border border-outline-variant/40 rounded p-space-sm flex flex-col gap-space-sm" onSubmit={(event) => void submitInvoice(event)}>
        <div className="flex flex-col gap-1">
          <label className={labelClass} htmlFor="invoice-account">Account</label>
          <select id="invoice-account" required value={accountId} onChange={(event) => setAccountId(event.target.value)} className={fieldClass}>
            <option value="">Choose an active account</option>
            {activeAccounts.map((account) => (
              <option key={account.id} value={String(account.id)}>{account.company_name}</option>
            ))}
          </select>
        </div>
        {Number.isInteger(selectedAccount) && selectedAccount > 0 && (
          <div className="flex flex-col gap-1.5">
            <span className={labelClass}>From contract</span>
            {contractLinesLoading ? (
              <p className="font-body-sm text-body-sm text-on-surface-variant">Loading contract items...</p>
            ) : contractLines.length === 0 ? (
              <p className="font-body-sm text-body-sm text-on-surface-variant">No active contract. Add line items below.</p>
            ) : (
              <>
                <p className="font-body-sm text-body-sm text-on-surface-variant">Add items from the active contract. Amounts stay editable. Domain renewal is billed at cost and is not added here.</p>
                <div className="overflow-x-auto border border-outline-variant/40 rounded">
                  <table className="w-full text-left">
                    <tbody>
                      {contractLines.map((item) => (
                        <tr key={item.key} className="border-t border-outline-variant/30 first:border-t-0">
                          <td className="px-2 py-1.5 font-body-sm text-body-sm text-on-surface">{item.description}</td>
                          <td className="px-2 py-1.5 font-body-sm text-body-sm text-on-surface tabular-nums whitespace-nowrap">${item.amount}</td>
                          <td className="px-2 py-1.5 text-right">
                            <button
                              type="button"
                              className={ghostClass}
                              aria-label={`Add ${item.description}`}
                              onClick={() => addContractLine(item)}
                              disabled={lines.length >= 20 && !(lines.length === 1 && lineIsEmpty(lines[0]))}
                            >
                              Add
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        )}
        <div className="flex flex-col gap-1 max-w-xs">
          <label className={labelClass} htmlFor="invoice-days">Days until due</label>
          <input id="invoice-days" required inputMode="numeric" value={days} onChange={(event) => setDays(event.target.value)} className={fieldClass} />
        </div>
        <div className="flex flex-col gap-1.5">
          <span className={labelClass}>Line items</span>
          {lines.map((line, index) => (
            <div key={index} className="grid grid-cols-1 sm:grid-cols-[1fr_4.5rem_7rem_auto] gap-1.5 items-center">
              <input aria-label={`Description ${index + 1}`} required value={line.description} onChange={(event) => setLines((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, description: event.target.value } : item))} placeholder="Homepage refresh" maxLength={200} className={fieldClass} />
              <input aria-label={`Quantity ${index + 1}`} required inputMode="numeric" value={line.quantity} onChange={(event) => setLines((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, quantity: event.target.value } : item))} className={fieldClass} />
              <input aria-label={`Amount ${index + 1}`} required inputMode="decimal" value={line.amount} onChange={(event) => setLines((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, amount: event.target.value } : item))} placeholder="1500.00" className={fieldClass} />
              {lines.length > 1 && (
                <button type="button" className={ghostClass} onClick={() => setLines((current) => current.filter((_, itemIndex) => itemIndex !== index))}>
                  Remove
                </button>
              )}
            </div>
          ))}
          {lines.length < 20 && (
            <button type="button" className={`self-start ${ghostClass}`} onClick={() => setLines((current) => [...current, emptyLine()])}>
              Add line
            </button>
          )}
        </div>
        <div className="flex flex-col gap-1">
          <label className={labelClass} htmlFor="invoice-memo">Note</label>
          <textarea id="invoice-memo" rows={2} value={memo} onChange={(event) => setMemo(event.target.value)} maxLength={500} className={fieldClass} />
        </div>
        <button type="submit" disabled={creating} className={`${buttonClass} self-start`}>
          {creating ? 'Sending...' : 'Send invoice'}
        </button>
      </form>
    </div>
  )
}

export function NewContractPage({
  account,
  saving,
  error,
  basePath,
  providerEmail,
  onCreate,
}: {
  account: Account | null
  saving: boolean
  error: string | null
  basePath: string
  providerEmail: string
  onCreate: (accountId: number, draft: ContractDraft) => Promise<Contract | null>
}) {
  const [draft, setDraft] = useState<ContractDraft | null>(null)

  useEffect(() => {
    if (account) setDraft(contractDraftFromAccount(account, providerEmail))
  }, [account, providerEmail])

  if (!account || !draft) {
    return (
      <div className="flex flex-col gap-space-sm">
        <Link to={basePath} className={ghostClass}>Back to accounts</Link>
        <p className="font-body-sm text-body-sm text-on-surface-variant">{error ?? 'That company is not available.'}</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-space-md max-w-3xl">
      <Link to={`${basePath}/accounts/${account.id}`} className={ghostClass}>Back to {account.company_name}</Link>
      <h2 className="font-headline-sm text-headline-sm text-on-surface">New contract</h2>
      <p className="font-body-sm text-body-sm text-on-surface-variant">Starts from the website redesign agreement. The contract stays a draft until you mark it ready. Company name, contact name, and contact email are filled from the customer record.</p>
      {account.status !== 'active' && (
        <p className="font-body-sm text-body-sm text-on-surface-variant" role="alert">Only an active account can receive a new contract.</p>
      )}
      <ContractForm
        draft={draft}
        saving={saving}
        error={error}
        submitLabel="Save draft"
        onChange={setDraft}
        onSubmit={async (next) => {
          await onCreate(account.id, next)
        }}
      />
    </div>
  )
}

export function ContractManagePage({
  account,
  contract,
  loading = false,
  saving,
  error,
  notice,
  basePath,
  client = false,
  onSave,
  onReady,
  onAccept,
  onTerminate,
}: {
  account: Account | null
  contract: Contract | null
  loading?: boolean
  saving: boolean
  error: string | null
  notice: string | null
  basePath: string
  client?: boolean
  onSave?: (id: number, draft: ContractDraft) => Promise<boolean>
  onReady?: (id: number) => Promise<boolean>
  onAccept?: (id: number, name: string) => Promise<boolean>
  onTerminate?: (id: number) => Promise<boolean>
}) {
  const [draft, setDraft] = useState<ContractDraft | null>(null)

  useEffect(() => {
    if (contract) setDraft(draftFromContract(contract))
  }, [contract])

  if (loading) {
    return <p className="font-label-tech text-label-tech text-outline">Loading...</p>
  }

  if (!contract) {
    return (
      <div className="flex flex-col gap-space-sm">
        <Link to={client ? basePath : (account ? `${basePath}/accounts/${account.id}` : basePath)} className={ghostClass}>
          {client ? 'Back to contracts' : 'Back to company'}
        </Link>
        <p className="font-body-sm text-body-sm text-on-surface-variant">{error ?? 'That contract is not available.'}</p>
      </div>
    )
  }

  const editable = !client && contract.status === 'draft' && draft && onSave
  return (
    <div className="flex flex-col gap-space-md">
      <div className="flex flex-wrap items-center justify-between gap-space-sm print:hidden">
        <Link to={client ? basePath : `${basePath}/accounts/${contract.account_id}`} className={ghostClass}>
          {client ? 'Back to contracts' : 'Back to company'}
        </Link>
        <ContractPrintBar onPrint={() => window.print()} />
      </div>
      {error && <p className="font-body-sm text-body-sm text-on-surface-variant print:hidden" role="alert">{error}</p>}
      {notice && <p className="font-body-sm text-body-sm text-tertiary print:hidden" role="status">{notice}</p>}
      {editable ? (
        <>
          <h2 className="font-headline-sm text-headline-sm text-on-surface print:hidden">Edit draft contract</h2>
          <p className="font-body-sm text-body-sm text-on-surface-variant print:hidden">Draft contracts can be edited before they are marked ready. Marking a draft ready is the admin sign-off.</p>
          <div className="print:hidden">
            <ContractForm
              draft={draft}
              saving={saving}
              error={error}
              submitLabel="Save draft"
              onChange={setDraft}
              onSubmit={async (next) => {
                await onSave(contract.id, next)
              }}
            />
          </div>
          {onReady && (
            <button type="button" disabled={saving} className={`${buttonClass} self-start print:hidden`} onClick={() => void onReady(contract.id)}>
              Mark ready
            </button>
          )}
          <div className="hidden print:block">
            <ContractDocument contract={contract} />
          </div>
        </>
      ) : (
        <>
          {!client && contract.status === 'active' && onTerminate && (
            <button type="button" disabled={saving} className={`${ghostClass} self-start print:hidden`} onClick={() => void onTerminate(contract.id)}>
              Terminate
            </button>
          )}
          {!client && contract.status === 'ready' && (
            <p className="font-body-sm text-body-sm text-on-surface-variant print:hidden">This contract is ready for the customer to accept. Acceptance makes it active and locks it.</p>
          )}
          {!client && contract.status !== 'draft' && contract.status !== 'ready' && (
            <p className="font-body-sm text-body-sm text-on-surface-variant print:hidden">Once active, a contract cannot be modified. Terminate it and start a new one.</p>
          )}
          {client && contract.status === 'ready' && onAccept && (
            <ContractAcceptForm
              saving={saving}
              error={error}
              onAccept={async (name) => {
                await onAccept(contract.id, name)
              }}
            />
          )}
          <ContractDocument contract={contract} />
        </>
      )}
    </div>
  )
}

export function ContractPrintAllPage({
  account,
  contracts,
  loading = false,
  error,
  basePath,
}: {
  account: Account | null
  contracts: Contract[]
  loading?: boolean
  error: string | null
  basePath: string
}) {
  if (loading) {
    return <p className="font-label-tech text-label-tech text-outline">Loading...</p>
  }
  if (!account) {
    return (
      <div className="flex flex-col gap-space-sm">
        <Link to={basePath} className={ghostClass}>Back to accounts</Link>
        <p className="font-body-sm text-body-sm text-on-surface-variant">{error ?? 'That company is not available.'}</p>
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-space-md">
      <div className="flex flex-wrap items-center justify-between gap-space-sm print:hidden">
        <Link to={`${basePath}/accounts/${account.id}`} className={ghostClass}>Back to {account.company_name}</Link>
        <ContractPrintBar onPrint={() => window.print()} />
      </div>
      <h2 className="font-headline-sm text-headline-sm text-on-surface print:hidden">Printable contracts</h2>
      {contracts.length === 0 ? (
        <p className="font-body-sm text-body-sm text-on-surface-variant">No contracts yet.</p>
      ) : (
        contracts.map((contract) => (
          <div key={contract.id} className="break-after-page">
            <ContractDocument contract={contract} />
          </div>
        ))
      )}
    </div>
  )
}
