import { useState, type FormEvent, type ReactNode } from 'react'

export type Role = 'admin' | 'client'

export type InvoiceLine = {
  description: string
  quantity: number
  amount: number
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
  hosted_url: string | null
  pdf_url: string | null
  customer_name: string | null
  lines: InvoiceLine[]
  contract: boolean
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

export type InvoiceDraft = {
  name: string
  email: string
  memo: string
  days_until_due: number
  lines: { description: string; quantity: number; amount: string }[]
}

type DraftLine = {
  description: string
  quantity: string
  amount: string
}

const fieldClass =
  'w-full bg-surface-container-lowest text-on-surface px-space-md py-3 rounded font-body-md text-body-md focus:outline-hidden focus:ring-2 focus:ring-primary focus:bg-surface transition-all placeholder:text-outline/60'
const labelClass = 'font-label-tech text-label-tech text-on-surface-variant uppercase'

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
  if (unix === null) return 'No due date'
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

export function PortalShell({ variant, children }: { variant: string; children: ReactNode }) {
  return (
    <div className="flex flex-col w-full">
      <div className="relative w-full max-w-[1280px] mx-auto px-margin-mobile md:px-margin pt-space-md md:pt-space-xl pb-24 overflow-hidden">
        <div className="absolute top-12 left-1/4 w-96 h-96 rounded-full bg-primary/10 blur-[120px] pointer-events-none -z-10"></div>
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
        {children}
      </div>
    </div>
  )
}

export function PortalDashboard({
  role,
  accountEmail,
  invoices,
  truncated,
  quota,
  quotaNote,
  error,
  notice,
  creating,
  onSignOut,
  onCreateInvoice,
}: {
  role: Role
  accountEmail: string
  invoices: Invoice[]
  truncated: boolean
  quota: EmailQuota | null
  quotaNote: string | null
  error: string | null
  notice: string | null
  creating: boolean
  onSignOut: () => void
  onCreateInvoice: (draft: InvoiceDraft) => Promise<boolean>
}) {
  const [clientName, setClientName] = useState('')
  const [clientEmail, setClientEmail] = useState('')
  const [memo, setMemo] = useState('')
  const [days, setDays] = useState('14')
  const [lines, setLines] = useState<DraftLine[]>([emptyLine()])
  const [formError, setFormError] = useState<string | null>(null)

  async function submitInvoice(event: FormEvent) {
    event.preventDefault()
    if (creating) return
    setFormError(null)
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
      name: clientName.trim(),
      email: clientEmail.trim(),
      memo: memo.trim(),
      days_until_due: due,
      lines: payloadLines,
    })
    if (!sent) return
    setClientName('')
    setClientEmail('')
    setMemo('')
    setDays('14')
    setLines([emptyLine()])
  }

  const shownError = formError ?? error

  return (
    <div className="flex flex-col gap-space-lg">
      <div className="flex flex-col gap-space-sm">
        <div className="flex flex-wrap items-center justify-between gap-space-sm">
          <p className="font-label-tech text-label-tech text-on-surface-variant">
            Signed in as {accountEmail}{role === 'admin' ? ' · Admin' : ''}
          </p>
          <button type="button" onClick={onSignOut} className="font-label-tech text-label-tech text-on-surface-variant hover:text-primary-fixed-dim transition-colors">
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

      {role === 'admin' && (
        <form className="bg-surface-container-low rounded-lg p-space-lg flex flex-col gap-space-md" onSubmit={(event) => void submitInvoice(event)}>
          <h2 className="font-headline-sm text-headline-sm text-on-surface">New invoice</h2>
          <p className="font-body-sm text-body-sm text-on-surface-variant">Stripe emails the client and hosts the payment page.</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-space-md">
            <div className="flex flex-col gap-1.5">
              <label className={labelClass} htmlFor="invoice-name">Client name</label>
              <input id="invoice-name" required value={clientName} onChange={(event) => setClientName(event.target.value)} autoComplete="name" maxLength={120} className={fieldClass} />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className={labelClass} htmlFor="invoice-email">Client email</label>
              <input id="invoice-email" required type="email" inputMode="email" autoComplete="email" value={clientEmail} onChange={(event) => setClientEmail(event.target.value)} maxLength={254} className={fieldClass} />
            </div>
          </div>
          <div className="flex flex-col gap-1.5 max-w-xs">
            <label className={labelClass} htmlFor="invoice-days">Days until due</label>
            <input id="invoice-days" required inputMode="numeric" value={days} onChange={(event) => setDays(event.target.value)} className={fieldClass} />
          </div>
          <div className="flex flex-col gap-space-sm">
            <span className={labelClass}>Line items</span>
            {lines.map((line, index) => (
              <div key={index} className="grid grid-cols-1 sm:grid-cols-[1fr_5rem_8rem_auto] gap-space-sm items-center">
                <input aria-label={`Description ${index + 1}`} required value={line.description} onChange={(event) => setLines((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, description: event.target.value } : item))} placeholder="Homepage refresh" maxLength={200} className={fieldClass} />
                <input aria-label={`Quantity ${index + 1}`} required inputMode="numeric" value={line.quantity} onChange={(event) => setLines((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, quantity: event.target.value } : item))} className={fieldClass} />
                <input aria-label={`Amount ${index + 1}`} required inputMode="decimal" value={line.amount} onChange={(event) => setLines((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, amount: event.target.value } : item))} placeholder="1500.00" className={fieldClass} />
                {lines.length > 1 && (
                  <button type="button" className="font-label-tech text-label-tech text-on-surface-variant hover:text-primary-fixed-dim" onClick={() => setLines((current) => current.filter((_, itemIndex) => itemIndex !== index))}>
                    Remove
                  </button>
                )}
              </div>
            ))}
            {lines.length < 20 && (
              <button type="button" className="self-start font-label-tech text-label-tech text-on-surface-variant hover:text-primary-fixed-dim" onClick={() => setLines((current) => [...current, emptyLine()])}>
                Add line
              </button>
            )}
          </div>
          <div className="flex flex-col gap-1.5">
            <label className={labelClass} htmlFor="invoice-memo">Note</label>
            <textarea id="invoice-memo" rows={3} value={memo} onChange={(event) => setMemo(event.target.value)} maxLength={500} className={fieldClass} />
          </div>
          <button type="submit" disabled={creating} className="w-full sm:w-auto px-8 py-3.5 rounded-full bg-surface-container-highest text-on-surface font-headline-sm text-body-md font-semibold hover:bg-primary hover:text-on-primary transition-all disabled:opacity-70">
            {creating ? 'Sending...' : 'Send invoice'}
          </button>
        </form>
      )}

      {shownError && <p className="font-body-sm text-body-sm text-on-surface-variant" role="alert">{shownError}</p>}
      {notice && <p className="font-body-sm text-body-sm text-tertiary" role="status">{notice}</p>}

      {invoices.length === 0 ? (
        <p className="font-body-md text-body-md text-on-surface-variant">No invoices yet.</p>
      ) : (
        <ul className="flex flex-col gap-space-md">
          {invoices.map((invoice) => {
            const pay = invoice.status === 'open' ? stripeHref(invoice.hosted_url) : null
            const view = stripeHref(invoice.hosted_url)
            const pdf = stripeHref(invoice.pdf_url)
            const contract = invoice.contract && /^in_[A-Za-z0-9]+$/.test(invoice.id)
              ? `/api/portal.php?action=contract&invoice=${encodeURIComponent(invoice.id)}`
              : null
            return (
              <li key={invoice.id} className="bg-surface-container-low rounded-lg p-space-lg flex flex-col gap-space-sm">
                <div className="flex flex-wrap items-baseline justify-between gap-space-sm">
                  <div className="flex flex-col gap-1">
                    <span className="font-headline-sm text-headline-sm text-on-surface">{invoice.number ?? 'Invoice'}</span>
                    {role === 'admin' && invoice.customer_name && (
                      <span className="font-body-sm text-body-sm text-on-surface-variant">{invoice.customer_name}</span>
                    )}
                  </div>
                  <span className="font-label-tech text-label-tech text-primary-fixed-dim">{statusLabel(invoice.status)}</span>
                </div>
                <p className="font-label-tech text-label-tech text-on-surface-variant">
                  {formatMoney(invoice.total, invoice.currency)} · {formatDate(invoice.due_date)}
                </p>
                {invoice.lines.length > 0 && (
                  <ul className="flex flex-col gap-1">
                    {invoice.lines.map((line, index) => (
                      <li key={`${invoice.id}-${index}`} className="flex justify-between gap-space-sm font-body-sm text-body-sm text-on-surface-variant">
                        <span>{line.description}{line.quantity > 1 ? ` × ${line.quantity}` : ''}</span>
                        <span>{formatMoney(line.amount, invoice.currency)}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="flex flex-wrap gap-space-md pt-space-xs">
                  {pay && (
                    <a className="font-label-tech text-label-tech text-primary-fixed-dim hover:text-primary-fixed" href={pay} rel="noreferrer" target="_blank">
                      Pay invoice
                    </a>
                  )}
                  {!pay && view && (
                    <a className="font-label-tech text-label-tech text-on-surface-variant hover:text-primary-fixed-dim" href={view} rel="noreferrer" target="_blank">
                      View invoice
                    </a>
                  )}
                  {pdf && (
                    <a className="font-label-tech text-label-tech text-on-surface-variant hover:text-primary-fixed-dim" href={pdf} rel="noreferrer" target="_blank">
                      Invoice PDF
                    </a>
                  )}
                  {contract && (
                    <a className="font-label-tech text-label-tech text-on-surface-variant hover:text-primary-fixed-dim" href={contract} rel="noreferrer" target="_blank">
                      View contract
                    </a>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {truncated && (
        <p className="font-body-sm text-body-sm text-on-surface-variant">Showing the latest invoices.</p>
      )}
    </div>
  )
}
