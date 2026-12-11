import { useEffect, useLayoutEffect, useState } from 'react'

type Role = 'admin' | 'client'

type InvoiceLine = {
  description: string
  quantity: number
  amount: number
}

type Invoice = {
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

type DraftLine = {
  description: string
  quantity: string
  amount: string
}

type QuotaPeriod = {
  used: number
  sent: number
  received: number
  limit: number | null
  remaining: number | null
  resets_at: string | null
}

type EmailQuota = {
  daily: QuotaPeriod
  monthly: QuotaPeriod
}

const fieldClass =
  'w-full bg-surface-container-lowest text-on-surface px-space-md py-3 rounded font-body-md text-body-md focus:outline-none focus:ring-2 focus:ring-primary focus:bg-surface transition-all placeholder:text-outline/60'
const labelClass = 'font-label-tech text-label-tech text-on-surface-variant uppercase'

const redeeming = new Map<string, Promise<{ ok: boolean; error?: string }>>()

function readToken(): string {
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ''))
  const token = params.get('t') ?? ''
  return token.length > 0 && token.length <= 4096 ? token : ''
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

function wholeCount(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 100000000 ? value : null
}

function quotaPeriod(value: unknown): QuotaPeriod | null {
  if (!value || typeof value !== 'object') return null
  const period = value as Record<string, unknown>
  const used = wholeCount(period.used)
  const sent = wholeCount(period.sent)
  const received = wholeCount(period.received)
  if (used === null || sent === null || received === null) return null
  const limit = period.limit === null ? null : wholeCount(period.limit)
  if (period.limit !== null && limit === null) return null
  const remaining = period.remaining === null ? null : wholeCount(period.remaining)
  if (period.remaining !== null && remaining === null) return null
  return {
    used,
    sent,
    received,
    limit,
    remaining,
    resets_at: typeof period.resets_at === 'string' ? period.resets_at : null,
  }
}

function formatReset(iso: string | null): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const formatted = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC',
    timeZoneName: 'short',
  }).format(date)
  return ` · resets ${formatted}`
}

function quotaLine(label: string, period: QuotaPeriod): string {
  const reset = formatReset(period.resets_at)
  const split = period.received > 0
    ? ` (${period.sent.toLocaleString('en-US')} sent, ${period.received.toLocaleString('en-US')} received)`
    : ''
  if (period.limit === null || period.remaining === null) {
    return `${label}: ${period.used.toLocaleString('en-US')} used${split} · no cap${reset}`
  }
  return `${label}: ${period.used.toLocaleString('en-US')}${split} of ${period.limit.toLocaleString('en-US')} · ${period.remaining.toLocaleString('en-US')} remaining${reset}`
}

function statusLabel(status: string): string {
  if (status === 'open') return 'Due'
  if (status === 'paid') return 'Paid'
  if (status === 'draft') return 'Draft'
  if (status === 'void') return 'Void'
  if (status === 'uncollectible') return 'Uncollectible'
  return 'Invoice'
}

async function readJson(response: Response): Promise<Record<string, unknown> | null> {
  try {
    const data = await response.json()
    return data !== null && typeof data === 'object' ? data as Record<string, unknown> : null
  } catch {
    return null
  }
}

function errorText(data: Record<string, unknown> | null, fallback: string): string {
  return typeof data?.error === 'string' ? data.error : fallback
}

function redeemToken(token: string): Promise<{ ok: boolean; error?: string }> {
  const existing = redeeming.get(token)
  if (existing) return existing
  const task = fetch('/api/portal.php?action=redeem', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token }),
  }).then(async (response) => {
    const data = await readJson(response)
    if (!response.ok || data?.ok !== true) {
      return { ok: false, error: errorText(data, 'This sign-in link is no longer valid.') }
    }
    return { ok: true }
  }).catch(() => ({ ok: false, error: 'This sign-in link is no longer valid.' }))
  redeeming.set(token, task)
  return task
}

function emptyLine(): DraftLine {
  return { description: '', quantity: '1', amount: '' }
}

export function PortalPage() {
  const [token] = useState(readToken)
  const [phase, setPhase] = useState<'loading' | 'unavailable' | 'signed-out' | 'sent' | 'ready'>('loading')
  const [role, setRole] = useState<Role | null>(null)
  const [accountEmail, setAccountEmail] = useState('')
  const [email, setEmail] = useState('')
  const [companyUrl, setCompanyUrl] = useState('')
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [truncated, setTruncated] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [creating, setCreating] = useState(false)
  const [clientName, setClientName] = useState('')
  const [clientEmail, setClientEmail] = useState('')
  const [memo, setMemo] = useState('')
  const [days, setDays] = useState('14')
  const [lines, setLines] = useState<DraftLine[]>([emptyLine()])
  const [quota, setQuota] = useState<EmailQuota | null>(null)
  const [quotaNote, setQuotaNote] = useState<string | null>(null)

  useLayoutEffect(() => {
    if (!token) return
    const next = window.location.pathname + window.location.search
    window.history.replaceState(window.history.state, '', next)
  }, [token])

  useEffect(() => {
    const previous = document.title
    document.title = 'Client portal — Justin Faulkner'
    let meta = document.querySelector('meta[name="robots"]')
    const created = !meta
    if (!meta) {
      meta = document.createElement('meta')
      meta.setAttribute('name', 'robots')
      document.head.appendChild(meta)
    }
    const content = meta.getAttribute('content')
    meta.setAttribute('content', 'noindex')
    return () => {
      document.title = previous
      if (created) meta?.remove()
      else if (content === null) meta?.removeAttribute('content')
      else meta?.setAttribute('content', content)
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    async function loadInvoices(): Promise<boolean> {
      const response = await fetch('/api/portal.php?action=invoices', { credentials: 'same-origin' })
      const data = await readJson(response)
      if (cancelled) return false
      if (response.status === 401) {
        setPhase('signed-out')
        return false
      }
      if (!response.ok || !data || !Array.isArray(data.invoices)) {
        setError(errorText(data, 'Invoices are unavailable right now.'))
        setPhase('ready')
        return true
      }
      setInvoices(data.invoices as Invoice[])
      setTruncated(data.truncated === true)
      if (data.role === 'admin' || data.role === 'client') setRole(data.role)
      setPhase('ready')
      return true
    }

    async function loadQuota() {
      const response = await fetch('/api/portal.php?action=usage', { credentials: 'same-origin' })
      const data = await readJson(response)
      if (cancelled) return
      const daily = quotaPeriod(data?.daily)
      const monthly = quotaPeriod(data?.monthly)
      if (!response.ok || data?.ok !== true || !daily || !monthly) {
        setQuota(null)
        setQuotaNote('Email quota is unavailable right now.')
        return
      }
      setQuota({ daily, monthly })
      setQuotaNote(null)
    }

    async function openSession() {
      try {
        if (token) {
          const redeemed = await redeemToken(token)
          if (cancelled) return
          if (!redeemed.ok) {
            setError(redeemed.error ?? 'This sign-in link is no longer valid.')
            setPhase('signed-out')
            return
          }
        }
        const response = await fetch('/api/portal.php?action=session', { credentials: 'same-origin' })
        const data = await readJson(response)
        if (cancelled) return
        if (response.status === 503) {
          setPhase('unavailable')
          return
        }
        if (!response.ok || !data || data.authenticated !== true) {
          setPhase('signed-out')
          return
        }
        if (data.role === 'admin' || data.role === 'client') setRole(data.role)
        if (typeof data.email === 'string') setAccountEmail(data.email)
        const signedIn = await loadInvoices()
        if (signedIn && data.role === 'admin') await loadQuota()
      } catch {
        if (!cancelled) setPhase('signed-out')
      }
    }

    void openSession()
    return () => {
      cancelled = true
    }
  }, [token])

  async function requestLink(event: React.FormEvent) {
    event.preventDefault()
    if (sending) return
    setSending(true)
    setError(null)
    try {
      const response = await fetch('/api/portal.php?action=request-link', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, company_url: companyUrl }),
      })
      const data = await readJson(response)
      if (response.status === 503) {
        setPhase('unavailable')
        return
      }
      if (!response.ok || data?.ok !== true) {
        setError(errorText(data, 'Could not send a sign-in link.'))
        return
      }
      setPhase('sent')
    } catch {
      setError('Could not send a sign-in link.')
    } finally {
      setSending(false)
    }
  }

  async function logout() {
    await fetch('/api/portal.php?action=logout', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    }).catch(() => undefined)
    setRole(null)
    setAccountEmail('')
    setInvoices([])
    setNotice(null)
    setQuota(null)
    setQuotaNote(null)
    setPhase('signed-out')
  }

  async function createInvoice(event: React.FormEvent) {
    event.preventDefault()
    if (creating) return
    setError(null)
    setNotice(null)
    const due = Number(days)
    if (!Number.isInteger(due) || due < 1 || due > 90) {
      setError('Due date must be between 1 and 90 days.')
      return
    }
    const payloadLines = []
    for (const line of lines) {
      if (!/^\d+$/.test(line.quantity)) {
        setError('Check the line items and try again.')
        return
      }
      payloadLines.push({
        description: line.description.trim(),
        quantity: Number(line.quantity),
        amount: line.amount.trim(),
      })
    }
    setCreating(true)
    try {
      const response = await fetch('/api/portal.php?action=invoice', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: clientName.trim(),
          email: clientEmail.trim(),
          memo: memo.trim(),
          days_until_due: due,
          idempotency_key: crypto.randomUUID(),
          lines: payloadLines,
        }),
      })
      const data = await readJson(response)
      if (!response.ok || data?.ok !== true) {
        setError(errorText(data, 'Stripe did not accept the invoice.'))
        return
      }
      const number = typeof data?.number === 'string' ? data.number : ''
      setNotice(number ? `Invoice ${number} was sent.` : 'The invoice was sent.')
      setClientName('')
      setClientEmail('')
      setMemo('')
      setDays('14')
      setLines([emptyLine()])
      const list = await fetch('/api/portal.php?action=invoices', { credentials: 'same-origin' })
      const listData = await readJson(list)
      if (list.ok && listData && Array.isArray(listData.invoices)) {
        setInvoices(listData.invoices as Invoice[])
        setTruncated(listData.truncated === true)
      }
    } catch {
      setError('Stripe did not accept the invoice.')
    } finally {
      setCreating(false)
    }
  }

  const variant = phase === 'ready' && role === 'admin' ? 'Manage' : phase === 'ready' ? 'Invoices' : 'Sign in'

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

        {phase === 'loading' && (
          <p className="font-label-tech text-label-tech text-outline">Loading...</p>
        )}

        {phase === 'unavailable' && (
          <p className="font-body-md text-body-md text-on-surface-variant max-w-2xl">The client portal is not available right now.</p>
        )}

        {phase === 'signed-out' && (
          <form className="relative max-w-xl flex flex-col gap-space-md bg-surface-container-low rounded-lg p-space-lg" onSubmit={requestLink}>
            <div className="absolute -left-[10000px] h-px w-px overflow-hidden" aria-hidden="true">
              <label htmlFor="portal-company-url">Company URL</label>
              <input id="portal-company-url" type="text" tabIndex={-1} autoComplete="off" value={companyUrl} onChange={(event) => setCompanyUrl(event.target.value)} />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className={labelClass} htmlFor="portal-email">Email</label>
              <input id="portal-email" required type="email" inputMode="email" autoComplete="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@company.com" className={fieldClass} />
            </div>
            <button type="submit" disabled={sending} className="w-full sm:w-auto px-8 py-3.5 rounded-full bg-surface-container-highest text-on-surface font-headline-sm text-body-md font-semibold hover:bg-primary hover:text-on-primary transition-all flex items-center justify-center gap-2 disabled:opacity-70">
              <span>{sending ? 'Sending...' : 'Email me a sign-in link'}</span>
              <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
            </button>
            {error && <p className="font-body-sm text-body-sm text-on-surface-variant" role="alert">{error}</p>}
          </form>
        )}

        {phase === 'sent' && (
          <div className="max-w-xl bg-surface-container-low rounded-lg p-space-lg flex items-start gap-3">
            <span className="material-symbols-outlined text-tertiary text-[24px]">mail</span>
            <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">
              If this address has a portal account, a sign-in link is on its way. It expires in 10 minutes and works once.
            </p>
          </div>
        )}

        {phase === 'ready' && (
          <div className="flex flex-col gap-space-lg">
            <div className="flex flex-wrap items-center justify-between gap-space-sm">
              <p className="font-label-tech text-label-tech text-on-surface-variant">
                Signed in as {accountEmail}{role === 'admin' ? ' · Admin' : ''}
              </p>
              <button type="button" onClick={() => void logout()} className="font-label-tech text-label-tech text-on-surface-variant hover:text-primary-fixed-dim transition-colors">
                Sign out
              </button>
            </div>

            {role === 'admin' && (quota || quotaNote) && (
              <div className="bg-surface-container-low rounded-lg p-space-lg flex flex-col gap-1">
                <h2 className="font-label-tech text-label-tech text-on-surface-variant uppercase">Email quota</h2>
                {quota ? (
                  <>
                    <p className="font-body-sm text-body-sm text-on-surface">{quotaLine('Today', quota.daily)}</p>
                    <p className="font-body-sm text-body-sm text-on-surface">{quotaLine('This month', quota.monthly)}</p>
                  </>
                ) : (
                  <p className="font-body-sm text-body-sm text-on-surface-variant">{quotaNote}</p>
                )}
              </div>
            )}

            {role === 'admin' && (
              <form className="bg-surface-container-low rounded-lg p-space-lg flex flex-col gap-space-md" onSubmit={createInvoice}>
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

            {error && <p className="font-body-sm text-body-sm text-on-surface-variant" role="alert">{error}</p>}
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
        )}
      </div>
    </div>
  )
}
