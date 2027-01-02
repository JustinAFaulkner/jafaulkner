import { useEffect, useMemo, useState } from 'react'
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
  accountBalance,
  adminViewFromPath,
  clientViewFromPath,
  type Account,
  type AccountDraft,
  type AccountStatus,
  type EmailQuota,
  type Invoice,
  type InvoiceDraft,
  type Role,
} from './portalView'
import type { Contract, ContractDraft, ContractDisplayStatus } from './contractDocument'

const quota: EmailQuota = {
  daily: {
    used: 42,
    sent: 42,
    received: 0,
    limit: 100,
    remaining: 58,
    resets_at: '2026-12-12T00:00:00.000Z',
  },
  monthly: {
    used: 860,
    sent: 860,
    received: 0,
    limit: 3000,
    remaining: 2140,
    resets_at: '2027-01-11T00:00:00.000Z',
  },
}

const seedAccounts: Account[] = [
  {
    id: 1,
    company_name: 'Northwind Studio',
    contact_name: 'Avery Chen',
    contact_email: 'avery@northwind.example',
    invoice_email: 'billing@northwind.example',
    status: 'active',
    balance: 'unpaid',
  },
  {
    id: 2,
    company_name: 'Closed Harbor',
    contact_name: 'Riley Shah',
    contact_email: 'riley@harbor.example',
    invoice_email: 'riley@harbor.example',
    status: 'inactive',
    balance: 'paid',
  },
]

function previewInvoice(partial: Partial<Invoice> & Pick<Invoice, 'id' | 'number' | 'status' | 'total' | 'customer_name' | 'created'>): Invoice {
  return {
    currency: 'usd',
    amount_due: partial.status === 'paid' ? 0 : partial.total,
    due_date: partial.created + 1209600,
    hosted_url: `https://invoice.stripe.com/i/acct_preview/${partial.id}`,
    pdf_url: `https://pay.stripe.com/invoice/acct_preview/${partial.id}`,
    lines: [{ description: 'Project work', quantity: 1, amount: partial.total }],
    ...partial,
  }
}

function previewContract(partial: Partial<Contract> & Pick<Contract, 'id' | 'account_id' | 'status' | 'effective_date' | 'end_date'>): Contract {
  const display: ContractDisplayStatus = partial.display_status
    ?? (partial.status === 'active' && partial.end_date <= '2027-01-01' ? 'ended' : partial.status)
  return {
    template_id: 'website-redesign',
    template_name: 'Website redesign agreement',
    title: 'Website Refresh & Ongoing Services',
    company_name: partial.account_id === 2 ? 'Closed Harbor' : 'Northwind Studio',
    contact_name: partial.account_id === 2 ? 'Riley Shah' : 'Avery Chen',
    contact_email: partial.account_id === 2 ? 'riley@harbor.example' : 'avery@northwind.example',
    provider_name: 'Justin Faulkner',
    provider_email: 'justinaveryfaulkner@gmail.com',
    governing_law: 'Tennessee',
    hosting: 'provider',
    domain: 'managed',
    project_payment: 'upfront',
    refresh_cents: 50000,
    hosting_cents: 2000,
    domain_cents: 500,
    hourly_cents: 3000,
    ...partial,
    display_status: display,
  }
}

const previewNow = Math.floor(Date.now() / 1000)

const seedInvoices: Record<number, Invoice[]> = {
  1: [
    previewInvoice({ id: 'in_preview7', number: 'INV-1052', status: 'open', total: 75000, customer_name: 'Northwind Studio', created: previewNow, due_date: previewNow + 1209600, lines: [{ description: 'Retainer', quantity: 1, amount: 75000 }] }),
    previewInvoice({ id: 'in_preview6', number: 'INV-1048', status: 'open', total: 90000, customer_name: 'Northwind Studio', created: 1796000000, lines: [{ description: 'Homepage refresh', quantity: 1, amount: 90000 }] }),
    previewInvoice({ id: 'in_preview5', number: 'INV-1042', status: 'paid', total: 180000, customer_name: 'Northwind Studio', created: 1793000000 }),
    previewInvoice({ id: 'in_preview4', number: 'INV-1038', status: 'paid', total: 240000, customer_name: 'Northwind Studio', created: 1790000000 }),
    previewInvoice({ id: 'in_preview3', number: 'INV-1031', status: 'void', total: 50000, customer_name: 'Northwind Studio', created: 1787000000 }),
    previewInvoice({ id: 'in_preview2', number: 'INV-1024', status: 'paid', total: 120000, customer_name: 'Northwind Studio', created: 1784000000 }),
    previewInvoice({ id: 'in_preview1', number: 'INV-1010', status: 'paid', total: 80000, customer_name: 'Northwind Studio', created: 1780000000 }),
  ],
  2: [
    previewInvoice({ id: 'in_harbor1', number: 'INV-0991', status: 'paid', total: 60000, customer_name: 'Closed Harbor', created: 1775000000 }),
  ],
}

const seedContracts: Record<number, Contract[]> = {
  1: [
    previewContract({ id: 11, account_id: 1, status: 'draft', effective_date: '2027-02-01', end_date: '2028-02-01', hosting: 'self', domain: 'self', project_payment: 'split' }),
    previewContract({ id: 12, account_id: 1, status: 'active', display_status: 'active', effective_date: '2026-06-01', end_date: '2027-06-01' }),
    previewContract({ id: 13, account_id: 1, status: 'active', display_status: 'ended', effective_date: '2025-01-01', end_date: '2026-01-01', refresh_cents: 45000 }),
    previewContract({ id: 14, account_id: 1, status: 'terminated', display_status: 'terminated', effective_date: '2024-03-01', end_date: '2025-03-01' }),
  ],
  2: [
    previewContract({ id: 21, account_id: 2, status: 'terminated', display_status: 'terminated', effective_date: '2024-01-01', end_date: '2025-01-01' }),
  ],
}

export function PortalPreviewPage({ role }: { role: Role }) {
  const location = useLocation()
  const navigate = useNavigate()
  const [notice, setNotice] = useState<string | null>(null)
  const [accounts, setAccounts] = useState<Account[]>(seedAccounts)
  const [invoicesByAccount, setInvoicesByAccount] = useState<Record<number, Invoice[]>>(seedInvoices)
  const [contractsByAccount, setContractsByAccount] = useState<Record<number, Contract[]>>(seedContracts)
  const basePath = role === 'admin' ? '/portal-preview/admin' : '/portal-preview/client'
  const adminView = adminViewFromPath(location.pathname, '/portal-preview/admin', location.search)
  const clientView = clientViewFromPath(location.pathname, '/portal-preview/client')

  useEffect(() => {
    setNotice(null)
  }, [location.pathname, location.search])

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

  const companyId = adminView.kind === 'company'
    ? adminView.id
    : adminView.kind === 'new-contract' || adminView.kind === 'contract' || adminView.kind === 'print-contracts'
      ? adminView.accountId
      : null
  const company = useMemo(() => {
    if (companyId === null) return null
    return accounts.find((account) => account.id === companyId) ?? null
  }, [accounts, companyId])

  const companyInvoices = company ? (invoicesByAccount[company.id] ?? []).slice(0, 5) : []
  const companyContracts = company ? (contractsByAccount[company.id] ?? []) : []
  const clientInvoices = invoicesByAccount[1] ?? []
  const accountsWithBalance = accounts.map((account) => ({
    ...account,
    balance: accountBalance(invoicesByAccount[account.id] ?? []),
  }))
  const clientContracts = (contractsByAccount[1] ?? []).filter((contract) => contract.status !== 'draft')
  const openContract = useMemo(() => {
    const id = role === 'admin' && adminView.kind === 'contract'
      ? adminView.contractId
      : role === 'client' && clientView.kind === 'contract'
        ? clientView.contractId
        : null
    if (id === null) return null
    return Object.values(contractsByAccount).flat().find((contract) => contract.id === id) ?? null
  }, [adminView, clientView, contractsByAccount, role])

  async function createInvoice(draft: InvoiceDraft): Promise<boolean> {
    const account = accounts.find((item) => item.id === draft.account_id && item.status === 'active')
    if (!account) {
      setNotice(null)
      return false
    }
    const nextNumber = `INV-01${String(Object.values(invoicesByAccount).flat().length + 50).padStart(2, '0')}`
    const created = previewInvoice({
      id: `in_preview_${Date.now()}`,
      number: nextNumber,
      status: 'open',
      total: draft.lines.reduce((sum, line) => sum + Math.round(Number(line.amount) * 100) * line.quantity, 0),
      customer_name: account.company_name,
      created: Math.floor(Date.now() / 1000),
    })
    setInvoicesByAccount((current) => ({
      ...current,
      [account.id]: [created, ...(current[account.id] ?? [])],
    }))
    setNotice(`Invoice ${nextNumber} was sent.`)
    return true
  }

  async function createAccount(draft: AccountDraft): Promise<Account | null> {
    const created: Account = {
      id: Math.max(0, ...accounts.map((account) => account.id)) + 1,
      company_name: draft.company_name,
      contact_name: draft.contact_name,
      contact_email: draft.contact_email,
      invoice_email: draft.invoice_email || draft.contact_email,
      status: 'active',
      balance: 'paid',
    }
    setAccounts((current) => [...current, created])
    setInvoicesByAccount((current) => ({ ...current, [created.id]: [] }))
    setNotice('The account was created.')
    navigate(`${basePath}/accounts/${created.id}`)
    return created
  }

  async function updateAccount(id: number, draft: AccountDraft): Promise<boolean> {
    setAccounts((current) => current.map((account) => account.id === id ? {
      ...account,
      company_name: draft.company_name,
      contact_name: draft.contact_name,
      contact_email: draft.contact_email,
      invoice_email: draft.invoice_email || draft.contact_email,
    } : account))
    setNotice('The account was updated.')
    return true
  }

  async function setAccountStatus(id: number, status: AccountStatus): Promise<boolean> {
    setAccounts((current) => current.map((account) => account.id === id ? { ...account, status } : account))
    setNotice(status === 'inactive' ? 'The account was inactivated.' : 'The account was reactivated.')
    return true
  }

  function nextContractId(): number {
    return Math.max(0, ...Object.values(contractsByAccount).flat().map((contract) => contract.id)) + 1
  }

  function contractFromDraft(id: number, accountId: number, draft: ContractDraft, status: Contract['status'] = 'draft'): Contract {
    return previewContract({
      id,
      account_id: accountId,
      status,
      display_status: status,
      company_name: draft.company_name,
      contact_name: draft.contact_name,
      contact_email: draft.contact_email,
      provider_name: draft.provider_name,
      provider_email: draft.provider_email,
      effective_date: draft.effective_date,
      end_date: draft.end_date,
      hosting: draft.hosting === 'provider' ? 'provider' : 'self',
      domain: draft.domain === 'managed' ? 'managed' : 'self',
      project_payment: draft.project_payment,
      refresh_cents: Math.round(Number(draft.refresh) * 100),
      hosting_cents: Math.round(Number(draft.hosting_rate) * 100),
      domain_cents: Math.round(Number(draft.domain_rate) * 100),
      hourly_cents: Math.round(Number(draft.hourly) * 100),
    })
  }

  async function createContract(accountId: number, draft: ContractDraft): Promise<Contract | null> {
    const account = accounts.find((item) => item.id === accountId && item.status === 'active')
    if (!account) return null
    const created = contractFromDraft(nextContractId(), accountId, draft)
    setContractsByAccount((current) => ({
      ...current,
      [accountId]: [created, ...(current[accountId] ?? [])],
    }))
    setNotice('The draft contract was saved.')
    navigate(`${basePath}/accounts/${accountId}/contracts/${created.id}`)
    return created
  }

  async function updateContract(id: number, draft: ContractDraft): Promise<boolean> {
    setContractsByAccount((current) => {
      const next = { ...current }
      for (const [accountId, rows] of Object.entries(next)) {
        next[Number(accountId)] = rows.map((contract) => contract.id === id && contract.status === 'draft' ? contractFromDraft(id, contract.account_id, draft) : contract)
      }
      return next
    })
    setNotice('The draft contract was updated.')
    return true
  }

  async function activateContract(id: number): Promise<boolean> {
    setContractsByAccount((current) => {
      const next = { ...current }
      for (const [accountId, rows] of Object.entries(next)) {
        next[Number(accountId)] = rows.map((contract) => contract.id === id ? { ...contract, status: 'active', display_status: contract.end_date <= '2027-01-01' ? 'ended' : 'active' } : contract)
      }
      return next
    })
    setNotice('The contract was marked active.')
    return true
  }

  async function terminateContract(id: number): Promise<boolean> {
    setContractsByAccount((current) => {
      const next = { ...current }
      for (const [accountId, rows] of Object.entries(next)) {
        next[Number(accountId)] = rows.map((contract) => contract.id === id ? { ...contract, status: 'terminated', display_status: 'terminated' } : contract)
      }
      return next
    })
    setNotice('The contract was terminated.')
    return true
  }

  if (role === 'client') {
    return (
      <PortalShell variant="Invoices" dense>
        {clientView.kind === 'contract' ? (
          <ContractManagePage
            account={null}
            contract={openContract && openContract.status !== 'draft' ? openContract : null}
            saving={false}
            error={null}
            notice={null}
            basePath={basePath}
            client
          />
        ) : (
          <ClientDashboard
            accountEmail="avery@northwind.example"
            invoices={clientInvoices}
            contracts={clientContracts}
            truncated={false}
            error={null}
            basePath={basePath}
            onSignOut={() => undefined}
          />
        )}
      </PortalShell>
    )
  }

  return (
    <PortalShell variant="Manage" dense>
      {adminView.kind === 'home' && (
        <AdminHome
          accountEmail="justinaveryfaulkner@gmail.com"
          accounts={accountsWithBalance}
          quota={quota}
          quotaNote={null}
          error={null}
          notice={notice}
          basePath={basePath}
          onSignOut={() => undefined}
        />
      )}
      {adminView.kind === 'company' && (
        <CompanyPage
          account={company}
          invoices={companyInvoices}
          contracts={companyContracts}
          invoicesError={null}
          savingAccount={false}
          error={null}
          notice={notice}
          basePath={basePath}
          onUpdateAccount={updateAccount}
          onSetAccountStatus={setAccountStatus}
        />
      )}
      {adminView.kind === 'new-contract' && (
        <NewContractPage
          account={company}
          saving={false}
          error={null}
          basePath={basePath}
          providerEmail="justinaveryfaulkner@gmail.com"
          onCreate={createContract}
        />
      )}
      {adminView.kind === 'contract' && (
        <ContractManagePage
          account={company}
          contract={openContract}
          saving={false}
          error={null}
          notice={notice}
          basePath={basePath}
          onSave={updateContract}
          onActivate={activateContract}
          onTerminate={terminateContract}
        />
      )}
      {adminView.kind === 'print-contracts' && (
        <ContractPrintAllPage
          account={company}
          contracts={companyContracts}
          error={null}
          basePath={basePath}
        />
      )}
      {adminView.kind === 'new-customer' && (
        <NewCustomerForm
          savingAccount={false}
          error={null}
          basePath={basePath}
          onCreateAccount={createAccount}
        />
      )}
      {adminView.kind === 'new-invoice' && (
        <NewInvoiceForm
          accounts={accounts}
          creating={false}
          error={null}
          notice={notice}
          initialAccountId={adminView.accountId}
          basePath={basePath}
          onCreateInvoice={createInvoice}
        />
      )}
    </PortalShell>
  )
}
