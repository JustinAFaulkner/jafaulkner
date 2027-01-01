import { useState, useRef, useEffect } from 'react'

const scopeOptions = [
  'The work',
  'A question',
  'Something else',
]

// Matches the addresses PHP's FILTER_VALIDATE_EMAIL accepts for this form.
// type="email" allows "test@test". The API returns 400 for that, because the
// domain must contain a dot and the final label must start with a letter.
const CONTACT_EMAIL =
  /^(?=.{1,1024}$)(?=.{1,64}@)[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/

function contactEmailAccepted(value: string): boolean {
  return CONTACT_EMAIL.test(value.trim())
}

export function ContactPage() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [organization, setOrganization] = useState('')
  const [selectedScopes, setSelectedScopes] = useState<string[]>([])
  const [message, setMessage] = useState('')
  const [companyUrl, setCompanyUrl] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [clock, setClock] = useState('')
  const copiedRef = useRef<string | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  useEffect(() => {
    function updateClock() {
      try {
        const now = new Date()
        setClock(
          new Intl.DateTimeFormat('en-US', {
            timeZone: 'America/New_York',
            hour12: true,
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          }).format(now),
        )
      } catch {
        setClock(new Date().toLocaleTimeString())
      }
    }
    updateClock()
    const interval = setInterval(updateClock, 1000)
    return () => clearInterval(interval)
  }, [])

  function toggleScope(scope: string) {
    setSelectedScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope],
    )
  }

  async function copyToClipboard(text: string, id: string) {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedId(id)
      copiedRef.current = id
      setTimeout(() => {
        if (copiedRef.current === id) setCopiedId(null)
      }, 2000)
    } catch {
      // clipboard not available
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (submitting) return
    if (!contactEmailAccepted(email)) {
      setError('Invalid email address')
      return
    }
    setSubmitting(true)
    setError(null)

    try {
      const response = await fetch('/api/contact.php', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name,
          email,
          organization,
          scopes: selectedScopes,
          message,
          contact_company_url: companyUrl,
        }),
      })

      if (!response.ok) {
        const data = await response.json().catch(() => null)
        throw new Error(data?.error ?? `Request failed (${response.status})`)
      }

      setSubmitted(true)
      setName('')
      setEmail('')
      setOrganization('')
      setSelectedScopes([])
      setMessage('')
      setCompanyUrl('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send message. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex flex-col w-full">
      <div className="relative w-full max-w-[1280px] mx-auto px-margin-mobile md:px-margin pt-space-md md:pt-space-xl pb-24 overflow-hidden">
        <div className="absolute top-12 left-1/4 w-96 h-96 rounded-full bg-primary/10 blur-[120px] pointer-events-none -z-10"></div>
        <div className="absolute top-1/2 right-10 w-[450px] h-[450px] rounded-full bg-secondary-container/20 blur-[140px] pointer-events-none -z-10"></div>

        {/* Editorial Header */}
        <header className="flex flex-col items-start gap-space-sm max-w-4xl mb-space-xl">
          <h1 className="font-display-hero text-headline-lg-mobile md:text-display-hero text-on-surface tracking-tight mt-space-xs">
            Let's <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-secondary to-tertiary">build something</span>
          </h1>
          <p className="font-body-lg text-body-md md:text-body-lg text-on-surface-variant max-w-4xl leading-relaxed">I work on payments, airline operations software, and backend systems.</p>
        </header>

{/* Main Grid: Form & Contact Matrix */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter items-start">
          {/* Form */}
          <div className="lg:col-span-7 bg-surface-container-low rounded-lg p-space-lg md:p-space-xl shadow-xl relative overflow-hidden">
            <form className="flex flex-col gap-space-md" onSubmit={handleSubmit}>
              <div className="absolute -left-[10000px] h-px w-px overflow-hidden" aria-hidden="true">
                <label htmlFor="contact-company-url">Company URL</label>
                <input id="contact-company-url" type="text" name="contact_company_url" tabIndex={-1} autoComplete="off" value={companyUrl} onChange={(e) => setCompanyUrl(e.target.value)} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-space-md">
                <div className="flex flex-col gap-1.5">
                  <label className="font-label-tech text-label-tech text-on-surface-variant uppercase" htmlFor="caller-name">Name / Handle *</label>
                  <input id="caller-name" required type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Elena Rostova" className="w-full bg-surface-container-lowest text-on-surface px-space-md py-3 rounded-DEFAULT font-body-md text-body-md focus:outline-hidden focus:ring-2 focus:ring-primary focus:bg-surface transition-all placeholder:text-outline/60 shadow-inner" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="font-label-tech text-label-tech text-on-surface-variant uppercase" htmlFor="caller-org">Organization</label>
                  <input id="caller-org" type="text" value={organization} onChange={(e) => setOrganization(e.target.value)} placeholder="Nexus Systems Inc." className="w-full bg-surface-container-lowest text-on-surface px-space-md py-3 rounded-DEFAULT font-body-md text-body-md focus:outline-hidden focus:ring-2 focus:ring-primary focus:bg-surface transition-all placeholder:text-outline/60 shadow-inner" />
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="font-label-tech text-label-tech text-on-surface-variant uppercase" htmlFor="caller-email">Direct Email *</label>
                <input id="caller-email" required type="email" inputMode="email" autoComplete="email" maxLength={1024} value={email} onChange={(e) => { setEmail(e.target.value); setError((current) => current === 'Invalid email address' ? null : current) }} placeholder="elena@domain.dev" aria-invalid={error === 'Invalid email address'} className="w-full bg-surface-container-lowest text-on-surface px-space-md py-3 rounded-DEFAULT font-body-md text-body-md focus:outline-hidden focus:ring-2 focus:ring-primary focus:bg-surface transition-all placeholder:text-outline/60 shadow-inner" />
              </div>
              <div className="flex flex-col gap-2 pt-1">
                <label className="font-label-tech text-label-tech text-on-surface-variant uppercase">Topic</label>
                <div className="flex flex-wrap gap-2">
                  {scopeOptions.map((scope) => {
                    const selected = selectedScopes.includes(scope)
                    return (
                      <button key={scope} type="button" onClick={() => toggleScope(scope)} className={`px-3.5 py-1.5 rounded-full font-label-tech text-label-tech transition-all hover:bg-surface-bright active:scale-95 ${selected ? 'bg-surface-container-highest text-on-surface' : 'bg-surface-container text-on-surface-variant'}`}>
                        {scope}
                      </button>
                    )
                  })}
                </div>
              </div>
              <div className="flex flex-col gap-1.5 pt-1">
                <div className="flex justify-between items-center">
                  <label className="font-label-tech text-label-tech text-on-surface-variant uppercase" htmlFor="message-body">Transmission Brief</label>
                  <span className="font-label-tech text-label-tech text-outline">Markdown supported</span>
                </div>
                <textarea id="message-body" required rows={4} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="What are you working on, or what would you like to talk about?" className="w-full bg-surface-container-lowest text-on-surface px-space-md py-3 rounded-DEFAULT font-body-md text-body-md focus:outline-hidden focus:ring-2 focus:ring-primary focus:bg-surface transition-all placeholder:text-outline/60 shadow-inner resize-y" />
              </div>
              <div className="flex flex-col sm:flex-row items-center justify-between gap-space-md pt-space-xs">
                <button type="submit" disabled={submitting} className="w-full sm:w-auto px-8 py-3.5 rounded-full bg-surface-container-highest text-on-surface font-headline-sm text-body-md font-semibold hover:bg-primary hover:text-on-primary hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2 group disabled:opacity-70 disabled:cursor-not-allowed border border-outline-variant/20 hover:border-primary">
                  {submitting ? (
                    <>
                      <span className="material-symbols-outlined text-[18px] animate-spin">refresh</span>
                      <span>Transmitting...</span>
                    </>
                  ) : (
                    <>
                      <span>Send Message</span>
                      <span className="material-symbols-outlined text-[18px] group-hover:translate-x-1 transition-transform">arrow_forward</span>
                    </>
                  )}
                </button>
              </div>

              {error && (
                <div className="mt-space-sm p-space-md rounded-DEFAULT bg-error-container/30 text-on-surface flex items-center gap-3 animate-fade-in">
                  <span className="material-symbols-outlined text-error text-[24px]">error</span>
                  <div className="flex flex-col">
                    <span className="font-headline-sm text-body-md font-semibold text-on-surface">Transmission Failed</span>
                    <span className="font-body-sm text-body-sm text-on-surface-variant">{error}</span>
                  </div>
                </div>
              )}

              {submitted && !error && (
                <div className="mt-space-sm p-space-md rounded-DEFAULT bg-surface-container-highest text-on-surface animate-fade-in flex items-center gap-3">
                  <span className="material-symbols-outlined text-tertiary text-[24px]">check_circle</span>
                  <div className="flex flex-col">
                    <span className="font-headline-sm text-body-md font-semibold text-on-surface">Transmission Dispatched</span>
                    <span className="font-body-sm text-body-sm text-on-surface-variant">Expect a reply within 48h.</span>
                  </div>
                </div>
              )}
            </form>
          </div>

          {/* Contact Matrix */}
          <div className="lg:col-span-5 flex flex-col gap-space-lg">
            <div className="bg-surface-container-low rounded-lg p-space-lg shadow-xl flex flex-col gap-space-md">
              <div className="flex items-center justify-between">
                <span className="font-label-tech text-label-tech text-outline uppercase tracking-wider">Fast Paths</span>
                <span className="material-symbols-outlined text-on-surface-variant text-[20px]">speed</span>
              </div>
              <button onClick={() => copyToClipboard('justinaveryfaulkner@gmail.com', 'copy-email')} className="w-full flex items-center justify-between p-space-md rounded-DEFAULT bg-surface-container-lowest hover:bg-surface-container transition-all group text-left cursor-pointer">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 shrink-0 rounded-full bg-surface-container-highest flex items-center justify-center text-on-surface group-hover:text-primary-fixed-dim transition-colors">
                    <span className="material-symbols-outlined text-[18px]">mail</span>
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="font-headline-sm text-body-sm font-semibold text-on-surface group-hover:text-primary-fixed-dim transition-colors">Email</span>
                    <span className="font-body-sm text-body-sm text-on-surface-variant truncate">justinaveryfaulkner@gmail.com</span>
                  </div>
                </div>
                <span className="material-symbols-outlined text-on-surface-variant group-hover:text-primary-fixed-dim text-[18px] shrink-0 transition-colors">{copiedId === 'copy-email' ? 'check' : 'content_copy'}</span>
              </button>
              <div className="flex items-center justify-between p-space-md rounded-DEFAULT bg-surface-container-lowest">
                <div className="flex flex-col min-w-0 gap-1">
                  <span className="font-headline-sm text-body-sm font-semibold text-on-surface">Current Base</span>
                  <span className="font-body-sm text-body-sm text-on-surface-variant">Johnson City, TN</span>
                  <div className="flex items-baseline gap-x-2 gap-y-0.5 flex-wrap">
                    <span className="font-headline-sm text-body-md font-semibold text-on-surface tabular-nums">{clock}</span>
                    <span className="font-label-tech text-label-tech text-primary font-semibold">EST / UTC-5</span>
                  </div>
                </div>
                <div className="flex items-center gap-1 text-tertiary font-label-tech text-label-tech">
                  <span className="material-symbols-outlined text-[16px]">pin_drop</span>
                  <span>US-EST</span>
                </div>
              </div>
              <a href="https://linkedin.com/in/jstnflknr" rel="noopener noreferrer" target="_blank" className="flex items-center justify-between p-space-md rounded-DEFAULT bg-surface-container-lowest hover:bg-surface-container transition-all group">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 shrink-0 rounded-full bg-surface-container-highest flex items-center justify-center text-on-surface group-hover:text-primary-fixed-dim transition-colors">
                    <span className="material-symbols-outlined text-[18px]">badge</span>
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="font-headline-sm text-body-sm font-semibold text-on-surface group-hover:text-primary-fixed-dim transition-colors">LinkedIn</span>
                    <span className="font-body-sm text-body-sm text-on-surface-variant truncate">linkedin.com/in/jstnflknr</span>
                  </div>
                </div>
                <span className="material-symbols-outlined text-on-surface-variant group-hover:text-primary-fixed-dim text-[18px] shrink-0 transition-colors">north_east</span>
              </a>
              <a href="https://github.com/JustinAFaulkner" rel="noopener noreferrer" target="_blank" className="flex items-center justify-between p-space-md rounded-DEFAULT bg-surface-container-lowest hover:bg-surface-container transition-all group">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 shrink-0 rounded-full bg-surface-container-highest flex items-center justify-center text-on-surface group-hover:text-primary-fixed-dim transition-colors">
                    <span className="material-symbols-outlined text-[18px]">code</span>
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="font-headline-sm text-body-sm font-semibold text-on-surface group-hover:text-primary-fixed-dim transition-colors">GitHub</span>
                    <span className="font-body-sm text-body-sm text-on-surface-variant truncate">github.com/JustinAFaulkner</span>
                  </div>
                </div>
                <span className="material-symbols-outlined text-on-surface-variant group-hover:text-primary-fixed-dim text-[18px] shrink-0 transition-colors">north_east</span>
              </a>
            </div>


          </div>
        </div>
      </div>
    </div>
  )
}
