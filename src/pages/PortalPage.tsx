import { useCallback, useEffect, useLayoutEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  AdminHome,
  ClientDashboard,
  CompanyPage,
  ContractManagePage,
  ContractPrintAllPage,
  NewContractPage,
  NewCustomerForm,
  NewInvoiceForm,
  PortalShell,
  adminViewFromPath,
  clientViewFromPath,
  type Account,
  type AccountDraft,
  type AccountStatus,
  type EmailQuota,
  type ContractInvoiceLine,
  type Invoice,
  type InvoiceDraft,
  type QuotaPeriod,
  type Role,
} from './portalView'
import type { Contract, ContractDraft } from './contractDocument'

const fieldClass =
  'w-full bg-surface-container-lowest text-on-surface px-space-md py-3 rounded font-body-md text-body-md focus:outline-hidden focus:ring-2 focus:ring-primary focus:bg-surface transition-all placeholder:text-outline/60'
const labelClass = 'font-label-tech text-label-tech text-on-surface-variant uppercase'

const redeeming = new Map<string, Promise<{ ok: boolean; error?: string }>>()

function readToken(): string {
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ''))
  const token = params.get('t') ?? ''
  return token.length > 0 && token.length <= 4096 ? token : ''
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

export function PortalPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const [token] = useState(readToken)
  const [phase, setPhase] = useState<'loading' | 'unavailable' | 'signed-out' | 'sent' | 'ready'>('loading')
  const [role, setRole] = useState<Role | null>(null)
  const [accountEmail, setAccountEmail] = useState('')
  const [email, setEmail] = useState('')
  const [companyUrl, setCompanyUrl] = useState('')
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [contracts, setContracts] = useState<Contract[]>([])
  const [truncated, setTruncated] = useState(false)
  const [accounts, setAccounts] = useState<Account[]>([])
  const [company, setCompany] = useState<Account | null>(null)
  const [companyInvoices, setCompanyInvoices] = useState<Invoice[]>([])
  const [companyContracts, setCompanyContracts] = useState<Contract[]>([])
  const [companyError, setCompanyError] = useState<string | null>(null)
  const [companyLoading, setCompanyLoading] = useState(false)
  const [openContract, setOpenContract] = useState<Contract | null>(null)
  const [contractLoading, setContractLoading] = useState(false)
  const [savingContract, setSavingContract] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [creating, setCreating] = useState(false)
  const [savingAccount, setSavingAccount] = useState(false)
  const [quota, setQuota] = useState<EmailQuota | null>(null)
  const [quotaNote, setQuotaNote] = useState<string | null>(null)
  const [invoiceAccountId, setInvoiceAccountId] = useState<number | null>(null)
  const [contractLines, setContractLines] = useState<ContractInvoiceLine[]>([])
  const [contractLinesLoading, setContractLinesLoading] = useState(false)

  const adminView = adminViewFromPath(location.pathname, '/portal', location.search)
  const clientView = clientViewFromPath(location.pathname, '/portal')
  const companyId = adminView.kind === 'company'
    ? adminView.id
    : adminView.kind === 'new-contract' || adminView.kind === 'contract' || adminView.kind === 'print-contracts'
      ? adminView.accountId
      : null
  const openContractId = role === 'admin' && adminView.kind === 'contract'
    ? adminView.contractId
    : role === 'client' && clientView.kind === 'contract'
      ? clientView.contractId
      : null
  const copyInvoiceId = role === 'admin' && adminView.kind === 'new-invoice' ? adminView.copyId : null
  const copyInvoice = copyInvoiceId
    ? invoices.find((invoice) => invoice.id === copyInvoiceId)
      ?? companyInvoices.find((invoice) => invoice.id === copyInvoiceId)
      ?? null
    : null
  const copyMissing = copyInvoiceId !== null && copyInvoice === null && phase === 'ready'

  useEffect(() => {
    setNotice(null)
  }, [location.pathname, location.search])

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

    async function loadContracts(): Promise<void> {
      const response = await fetch('/api/portal.php?action=contracts', { credentials: 'same-origin' })
      const data = await readJson(response)
      if (cancelled) return
      if (!response.ok || !data || !Array.isArray(data.contracts)) {
        setError(errorText(data, 'Contracts are unavailable right now.'))
        return
      }
      setContracts(data.contracts as Contract[])
    }

    async function loadAccounts(): Promise<void> {
      const response = await fetch('/api/portal.php?action=accounts&status=all', { credentials: 'same-origin' })
      const data = await readJson(response)
      if (cancelled) return
      if (!response.ok || !data || !Array.isArray(data.accounts)) {
        setError(errorText(data, 'Accounts are unavailable right now.'))
        return
      }
      setAccounts(data.accounts as Account[])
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
        if (signedIn && data.role === 'client') {
          await loadContracts()
        }
        if (signedIn && data.role === 'admin') {
          await loadAccounts()
          await loadQuota()
        }
      } catch {
        if (!cancelled) setPhase('signed-out')
      }
    }

    void openSession()
    return () => {
      cancelled = true
    }
  }, [token])

  useEffect(() => {
    if (phase !== 'ready' || role !== 'admin' || companyId === null) {
      setCompany(null)
      setCompanyInvoices([])
      setCompanyContracts([])
      setCompanyError(null)
      setCompanyLoading(false)
      return
    }
    let cancelled = false
    setCompanyLoading(true)
    async function loadCompany() {
      const response = await fetch(`/api/portal.php?action=account&id=${companyId}`, { credentials: 'same-origin' })
      const data = await readJson(response)
      if (cancelled) return
      if (!response.ok || !data || data.ok !== true || !data.account || typeof data.account !== 'object') {
        setCompany(null)
        setCompanyInvoices([])
        setCompanyContracts([])
        setCompanyError(errorText(data, 'That company is not available.'))
        setCompanyLoading(false)
        return
      }
      setCompany(data.account as Account)
      setCompanyInvoices(Array.isArray(data.invoices) ? data.invoices as Invoice[] : [])
      setCompanyContracts(Array.isArray(data.contracts) ? data.contracts as Contract[] : [])
      setCompanyError(null)
      setCompanyLoading(false)
    }
    void loadCompany().catch(() => {
      if (!cancelled) {
        setCompany(null)
        setCompanyError('That company is not available.')
        setCompanyLoading(false)
      }
    })
    return () => {
      cancelled = true
    }
  }, [phase, role, companyId])

  useEffect(() => {
    if (phase !== 'ready' || role !== 'admin' || adminView.kind !== 'new-invoice' || invoiceAccountId === null) {
      setContractLines([])
      setContractLinesLoading(false)
      return
    }
    let cancelled = false
    setContractLinesLoading(true)
    async function loadContractLines() {
      const response = await fetch(`/api/portal.php?action=invoice-lines&account=${invoiceAccountId}`, { credentials: 'same-origin' })
      const data = await readJson(response)
      if (cancelled) return
      if (!response.ok || !data || data.ok !== true || !Array.isArray(data.lines)) {
        setContractLines([])
        setContractLinesLoading(false)
        return
      }
      setContractLines(data.lines as ContractInvoiceLine[])
      setContractLinesLoading(false)
    }
    void loadContractLines().catch(() => {
      if (!cancelled) {
        setContractLines([])
        setContractLinesLoading(false)
      }
    })
    return () => {
      cancelled = true
    }
  }, [phase, role, adminView.kind, invoiceAccountId])

  const handleInvoiceAccountId = useCallback((accountId: number | null) => {
    setInvoiceAccountId(accountId)
  }, [])

  useEffect(() => {
    if (phase !== 'ready' || openContractId === null) {
      setOpenContract(null)
      setContractLoading(false)
      return
    }
    let cancelled = false
    setContractLoading(true)
    async function loadContract() {
      const response = await fetch(`/api/portal.php?action=contract&id=${openContractId}`, { credentials: 'same-origin' })
      const data = await readJson(response)
      if (cancelled) return
      if (!response.ok || !data || data.ok !== true || !data.contract || typeof data.contract !== 'object') {
        setOpenContract(null)
        setError(errorText(data, 'That contract is not available.'))
        setContractLoading(false)
        return
      }
      setOpenContract(data.contract as Contract)
      setContractLoading(false)
    }
    void loadContract().catch(() => {
      if (!cancelled) {
        setOpenContract(null)
        setError('That contract is not available.')
        setContractLoading(false)
      }
    })
    return () => {
      cancelled = true
    }
  }, [phase, openContractId])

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
    setContracts([])
    setAccounts([])
    setCompany(null)
    setCompanyInvoices([])
    setCompanyContracts([])
    setOpenContract(null)
    setNotice(null)
    setQuota(null)
    setQuotaNote(null)
    setPhase('signed-out')
    if (location.pathname !== '/portal') navigate('/portal')
  }

  async function refreshAdminLists() {
    const accountsResponse = await fetch('/api/portal.php?action=accounts&status=all', { credentials: 'same-origin' })
    const accountsData = await readJson(accountsResponse)
    if (accountsResponse.ok && accountsData && Array.isArray(accountsData.accounts)) {
      setAccounts(accountsData.accounts as Account[])
    }
  }

  async function refreshCompany(id: number) {
    const response = await fetch(`/api/portal.php?action=account&id=${id}`, { credentials: 'same-origin' })
    const data = await readJson(response)
    if (response.ok && data && data.ok === true && data.account && typeof data.account === 'object') {
      setCompany(data.account as Account)
      setCompanyInvoices(Array.isArray(data.invoices) ? data.invoices as Invoice[] : [])
      setCompanyContracts(Array.isArray(data.contracts) ? data.contracts as Contract[] : [])
      setCompanyError(null)
    }
  }

  function contractPayload(accountId: number, draft: ContractDraft) {
    return {
      account_id: accountId,
      template_id: draft.template_id,
      company_name: draft.company_name.trim(),
      contact_name: draft.contact_name.trim(),
      contact_email: draft.contact_email.trim(),
      provider_name: draft.provider_name.trim(),
      provider_email: draft.provider_email.trim(),
      effective_date: draft.effective_date,
      end_date: draft.end_date,
      hosting: draft.hosting,
      domain: draft.domain,
      project_payment: draft.project_payment,
      refresh: draft.refresh.trim(),
      hosting_rate: draft.hosting_rate.trim(),
      domain_rate: draft.domain_rate.trim(),
      hourly: draft.hourly.trim(),
    }
  }

  async function createContract(accountId: number, draft: ContractDraft): Promise<Contract | null> {
    if (savingContract) return null
    setError(null)
    setNotice(null)
    setSavingContract(true)
    try {
      const response = await fetch('/api/portal.php?action=contract', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(contractPayload(accountId, draft)),
      })
      const data = await readJson(response)
      if (!response.ok || data?.ok !== true || !data.contract || typeof data.contract !== 'object') {
        setError(errorText(data, 'The contract was not saved.'))
        return null
      }
      const created = data.contract as Contract
      setNotice('The draft contract was saved.')
      await refreshCompany(accountId)
      navigate(`/portal/accounts/${accountId}/contracts/${created.id}`)
      return created
    } catch {
      setError('The contract was not saved.')
      return null
    } finally {
      setSavingContract(false)
    }
  }

  async function updateContract(id: number, draft: ContractDraft): Promise<boolean> {
    if (savingContract || !openContract) return false
    setError(null)
    setNotice(null)
    setSavingContract(true)
    try {
      const response = await fetch('/api/portal.php?action=contract-update', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...contractPayload(openContract.account_id, draft) }),
      })
      const data = await readJson(response)
      if (!response.ok || data?.ok !== true || !data.contract || typeof data.contract !== 'object') {
        setError(errorText(data, 'The contract was not saved.'))
        return false
      }
      setOpenContract(data.contract as Contract)
      setNotice('The draft contract was updated.')
      await refreshCompany(openContract.account_id)
      return true
    } catch {
      setError('The contract was not saved.')
      return false
    } finally {
      setSavingContract(false)
    }
  }

  async function setContractStatus(id: number, action: 'contract-on' | 'contract-off'): Promise<boolean> {
    if (savingContract) return false
    setError(null)
    setNotice(null)
    setSavingContract(true)
    try {
      const response = await fetch(`/api/portal.php?action=${action}`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      })
      const data = await readJson(response)
      if (!response.ok || data?.ok !== true || !data.contract || typeof data.contract !== 'object') {
        setError(errorText(data, 'The contract status was not saved.'))
        return false
      }
      const next = data.contract as Contract
      setOpenContract(next)
      setNotice(action === 'contract-on' ? 'The contract was marked ready.' : 'The contract was terminated.')
      await refreshCompany(next.account_id)
      return true
    } catch {
      setError('The contract status was not saved.')
      return false
    } finally {
      setSavingContract(false)
    }
  }

  async function acceptContract(id: number, name: string): Promise<boolean> {
    if (savingContract) return false
    setError(null)
    setNotice(null)
    setSavingContract(true)
    try {
      const response = await fetch('/api/portal.php?action=contract-accept', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, name, accepted: true }),
      })
      const data = await readJson(response)
      if (!response.ok || data?.ok !== true || !data.contract || typeof data.contract !== 'object') {
        setError(errorText(data, 'The contract was not accepted.'))
        return false
      }
      const next = data.contract as Contract
      setOpenContract(next)
      setNotice(typeof data.invoice_error === 'string' && data.invoice_error !== '' ? data.invoice_error : 'The contract was accepted.')
      const listResponse = await fetch('/api/portal.php?action=contracts', { credentials: 'same-origin' })
      const listData = await readJson(listResponse)
      if (listResponse.ok && listData && Array.isArray(listData.contracts)) {
        setContracts(listData.contracts as Contract[])
      }
      return true
    } catch {
      setError('The contract was not accepted.')
      return false
    } finally {
      setSavingContract(false)
    }
  }

  async function createInvoice(draft: InvoiceDraft): Promise<boolean> {
    if (creating) return false
    setError(null)
    setNotice(null)
    setCreating(true)
    try {
      const response = await fetch('/api/portal.php?action=invoice', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          account_id: draft.account_id,
          memo: draft.memo,
          days_until_due: draft.days_until_due,
          idempotency_key: crypto.randomUUID(),
          lines: draft.lines,
        }),
      })
      const data = await readJson(response)
      if (!response.ok || data?.ok !== true) {
        setError(errorText(data, 'Stripe did not accept the invoice.'))
        return false
      }
      const number = typeof data?.number === 'string' ? data.number : ''
      setNotice(number ? `Invoice ${number} was sent.` : 'The invoice was sent.')
      return true
    } catch {
      setError('Stripe did not accept the invoice.')
      return false
    } finally {
      setCreating(false)
    }
  }

  async function createAccount(draft: AccountDraft): Promise<Account | null> {
    if (savingAccount) return null
    setError(null)
    setNotice(null)
    setSavingAccount(true)
    try {
      const response = await fetch('/api/portal.php?action=account', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft),
      })
      const data = await readJson(response)
      if (!response.ok || data?.ok !== true || !data.account || typeof data.account !== 'object') {
        setError(errorText(data, 'The account was not saved.'))
        return null
      }
      const created = data.account as Account
      setNotice('The account was created.')
      await refreshAdminLists()
      navigate(`/portal/accounts/${created.id}`)
      return created
    } catch {
      setError('The account was not saved.')
      return null
    } finally {
      setSavingAccount(false)
    }
  }

  async function updateAccount(id: number, draft: AccountDraft): Promise<boolean> {
    if (savingAccount) return false
    setError(null)
    setNotice(null)
    setSavingAccount(true)
    try {
      const response = await fetch('/api/portal.php?action=account-update', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...draft }),
      })
      const data = await readJson(response)
      if (!response.ok || data?.ok !== true) {
        setError(errorText(data, 'The account was not saved.'))
        return false
      }
      setNotice('The account was updated.')
      await refreshAdminLists()
      await refreshCompany(id)
      return true
    } catch {
      setError('The account was not saved.')
      return false
    } finally {
      setSavingAccount(false)
    }
  }

  async function setAccountStatus(id: number, status: AccountStatus): Promise<boolean> {
    if (savingAccount) return false
    setError(null)
    setNotice(null)
    setSavingAccount(true)
    try {
      const response = await fetch(`/api/portal.php?action=${status === 'inactive' ? 'account-off' : 'account-on'}`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      })
      const data = await readJson(response)
      if (!response.ok || data?.ok !== true) {
        setError(errorText(data, 'The account status was not saved.'))
        return false
      }
      setNotice(status === 'inactive' ? 'The account was inactivated.' : 'The account was reactivated.')
      await refreshAdminLists()
      await refreshCompany(id)
      return true
    } catch {
      setError('The account status was not saved.')
      return false
    } finally {
      setSavingAccount(false)
    }
  }

  const signedIn = phase === 'ready' && (role === 'admin' || role === 'client')
  const variant = signedIn && role === 'admin' ? 'Manage' : signedIn ? 'Invoices' : 'Sign in'

  return (
    <PortalShell variant={variant} dense={signedIn}>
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

        {signedIn && role === 'client' && clientView.kind === 'home' && (
          <ClientDashboard
            accountEmail={accountEmail}
            invoices={invoices}
            contracts={contracts}
            truncated={truncated}
            error={error}
            basePath="/portal"
            onSignOut={() => void logout()}
          />
        )}

        {signedIn && role === 'client' && clientView.kind === 'contract' && (
          <ContractManagePage
            account={null}
            contract={openContract}
            loading={contractLoading}
            saving={savingContract}
            error={error}
            notice={notice}
            basePath="/portal"
            client
            onAccept={acceptContract}
          />
        )}

        {signedIn && role === 'admin' && adminView.kind === 'home' && (
          <AdminHome
            accountEmail={accountEmail}
            accounts={accounts}
            quota={quota}
            quotaNote={quotaNote}
            error={error}
            notice={notice}
            basePath="/portal"
            onSignOut={() => void logout()}
          />
        )}

        {signedIn && role === 'admin' && adminView.kind === 'company' && (
          <CompanyPage
            account={company}
            invoices={companyInvoices}
            contracts={companyContracts}
            invoicesError={companyError}
            loading={companyLoading}
            savingAccount={savingAccount}
            error={error}
            notice={notice}
            basePath="/portal"
            onUpdateAccount={updateAccount}
            onSetAccountStatus={setAccountStatus}
          />
        )}

        {signedIn && role === 'admin' && adminView.kind === 'new-contract' && (
          <NewContractPage
            account={company}
            saving={savingContract}
            error={error ?? companyError}
            basePath="/portal"
            providerEmail={accountEmail}
            onCreate={createContract}
          />
        )}

        {signedIn && role === 'admin' && adminView.kind === 'contract' && (
          <ContractManagePage
            account={company}
            contract={openContract}
            loading={contractLoading || companyLoading}
            saving={savingContract}
            error={error}
            notice={notice}
            basePath="/portal"
            onSave={updateContract}
            onReady={(id) => setContractStatus(id, 'contract-on')}
            onTerminate={(id) => setContractStatus(id, 'contract-off')}
          />
        )}

        {signedIn && role === 'admin' && adminView.kind === 'print-contracts' && (
          <ContractPrintAllPage
            account={company}
            contracts={companyContracts}
            loading={companyLoading}
            error={companyError}
            basePath="/portal"
          />
        )}

        {signedIn && role === 'admin' && adminView.kind === 'new-customer' && (
          <NewCustomerForm
            savingAccount={savingAccount}
            error={error}
            basePath="/portal"
            onCreateAccount={createAccount}
          />
        )}

        {signedIn && role === 'admin' && adminView.kind === 'new-invoice' && (
          <NewInvoiceForm
            accounts={accounts}
            creating={creating}
            error={error}
            notice={notice}
            initialAccountId={adminView.accountId}
            copyInvoice={copyInvoice}
            copyMissing={copyMissing}
            contractLines={contractLines}
            contractLinesLoading={contractLinesLoading}
            basePath="/portal"
            onAccountIdChange={handleInvoiceAccountId}
            onCreateInvoice={createInvoice}
          />
        )}
    </PortalShell>
  )
}
