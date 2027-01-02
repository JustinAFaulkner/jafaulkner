import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  AdminHome,
  ClientDashboard,
  CompanyPage,
  NewCustomerForm,
  NewInvoiceForm,
  PortalShell,
  adminViewFromPath,
  type Account,
  type AccountDraft,
  type AccountStatus,
  type EmailQuota,
  type Invoice,
  type InvoiceDraft,
  type Role,
} from './portalView'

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
  },
  {
    id: 2,
    company_name: 'Closed Harbor',
    contact_name: 'Riley Shah',
    contact_email: 'riley@harbor.example',
    invoice_email: 'riley@harbor.example',
    status: 'inactive',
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
    contract: false,
    ...partial,
  }
}

const seedInvoices: Record<number, Invoice[]> = {
  1: [
    previewInvoice({ id: 'in_preview6', number: 'INV-1048', status: 'open', total: 90000, customer_name: 'Northwind Studio', created: 1796000000, contract: true, lines: [{ description: 'Homepage refresh', quantity: 1, amount: 90000 }] }),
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

export function PortalPreviewPage({ role }: { role: Role }) {
  const location = useLocation()
  const navigate = useNavigate()
  const [notice, setNotice] = useState<string | null>(null)
  const [accounts, setAccounts] = useState<Account[]>(seedAccounts)
  const [invoicesByAccount, setInvoicesByAccount] = useState<Record<number, Invoice[]>>(seedInvoices)
  const basePath = '/portal-preview/admin'
  const adminView = adminViewFromPath(location.pathname, basePath, location.search)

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

  const company = useMemo(() => {
    if (adminView.kind !== 'company') return null
    return accounts.find((account) => account.id === adminView.id) ?? null
  }, [accounts, adminView])

  const companyInvoices = company ? (invoicesByAccount[company.id] ?? []).slice(0, 5) : []
  const clientInvoices = invoicesByAccount[1] ?? []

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

  if (role === 'client') {
    return (
      <PortalShell variant="Invoices" dense>
        <ClientDashboard
          accountEmail="client@example.com"
          invoices={clientInvoices}
          truncated={false}
          error={null}
          onSignOut={() => undefined}
        />
      </PortalShell>
    )
  }

  return (
    <PortalShell variant="Manage" dense>
      {adminView.kind === 'home' && (
        <AdminHome
          accountEmail="justinaveryfaulkner@gmail.com"
          accounts={accounts}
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
          invoicesError={null}
          savingAccount={false}
          error={null}
          notice={notice}
          basePath={basePath}
          onUpdateAccount={updateAccount}
          onSetAccountStatus={setAccountStatus}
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
