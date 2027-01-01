import { useEffect, useState } from 'react'
import { PortalDashboard, PortalShell, type Account, type AccountDraft, type AccountStatus, type EmailQuota, type Invoice, type InvoiceDraft, type Role } from './portalView'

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

const accounts: Account[] = [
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

const invoices: Invoice[] = [
  {
    id: 'in_previewopen',
    number: 'INV-1042',
    status: 'open',
    currency: 'usd',
    total: 180000,
    amount_due: 180000,
    due_date: 1795000000,
    created: 1793000000,
    hosted_url: 'https://invoice.stripe.com/i/acct_preview/open',
    pdf_url: 'https://pay.stripe.com/invoice/acct_preview/open',
    customer_name: 'Northwind Studio',
    lines: [
      { description: 'Homepage refresh', quantity: 1, amount: 150000 },
      { description: 'Extra page', quantity: 2, amount: 30000 },
    ],
    contract: true,
  },
  {
    id: 'in_previewpaid',
    number: 'INV-1038',
    status: 'paid',
    currency: 'usd',
    total: 240000,
    amount_due: 0,
    due_date: 1792000000,
    created: 1790000000,
    hosted_url: 'https://invoice.stripe.com/i/acct_preview/paid',
    pdf_url: 'https://pay.stripe.com/invoice/acct_preview/paid',
    customer_name: 'Northwind Studio',
    lines: [{ description: 'Site refresh', quantity: 1, amount: 240000 }],
    contract: false,
  },
]

export function PortalPreviewPage({ role }: { role: Role }) {
  const [notice, setNotice] = useState<string | null>(null)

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

  async function createInvoice(_draft: InvoiceDraft): Promise<boolean> {
    setNotice('Invoice INV-0099 was sent.')
    return true
  }

  async function createAccount(_draft: AccountDraft): Promise<boolean> {
    setNotice('The account was created.')
    return true
  }

  async function updateAccount(_id: number, _draft: AccountDraft): Promise<boolean> {
    setNotice('The account was updated.')
    return true
  }

  async function setAccountStatus(_id: number, status: AccountStatus): Promise<boolean> {
    setNotice(status === 'inactive' ? 'The account was inactivated.' : 'The account was reactivated.')
    return true
  }

  return (
    <PortalShell variant={role === 'admin' ? 'Manage' : 'Invoices'}>
      <PortalDashboard
        role={role}
        accountEmail={role === 'admin' ? 'justinaveryfaulkner@gmail.com' : 'client@example.com'}
        invoices={invoices}
        truncated={false}
        accounts={role === 'admin' ? accounts : []}
        quota={role === 'admin' ? quota : null}
        quotaNote={null}
        error={null}
        notice={notice}
        creating={false}
        savingAccount={false}
        onSignOut={() => undefined}
        onCreateInvoice={createInvoice}
        onCreateAccount={createAccount}
        onUpdateAccount={updateAccount}
        onSetAccountStatus={setAccountStatus}
      />
    </PortalShell>
  )
}
