import { useEffect, useState } from 'react'
import { Link, useLocation, Outlet } from 'react-router-dom'
import { useLenis } from 'lenis/react'
import { ThemeToggle } from './ThemeToggle'
import { applyTheme, currentTheme, type Theme } from '../lib/theme'

const navItems = [
  { path: '/', label: 'Home', icon: 'grid_view' },
  { path: '/experience', label: 'Experience', icon: 'timeline' },
  { path: '/stack', label: 'Stack', icon: 'memory' },
  // Projects stays out of the bar. When it returns, Contact shifts right.
  //{ path: '/projects', label: 'Projects', icon: 'deployed_code' },
  { path: '/contact', label: 'Contact', icon: 'mail' },
]

function isActive(currentPath: string, itemPath: string): boolean {
  if (itemPath === '/') {
    return currentPath === '/' || currentPath === '/work'
  }
  return currentPath === itemPath
}

function pageFocusKey(pathname: string): string {
  if (pathname === '/portal' || pathname.startsWith('/portal/')) return '/portal'
  if (pathname === '/portal-preview/admin' || pathname.startsWith('/portal-preview/admin/')) return '/portal-preview/admin'
  return pathname
}

function SocialLinks({ large = false }: { large?: boolean }) {
  const box = large ? 'h-[var(--nav-social)] w-[var(--nav-social)]' : 'h-9 w-9'
  const icon = large ? 'h-[var(--nav-icon)] w-[var(--nav-icon)]' : 'h-[18px] w-[18px]'
  const glyph = large ? 'text-[length:var(--nav-icon)]' : 'text-[18px]'
  return (
    <>
      <a aria-label="GitHub Profile" className={`${box} rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors`} href="https://github.com/JustinAFaulkner/" rel="noopener" target="_blank">
        <svg viewBox="0 0 24 24" aria-hidden="true" className={icon}><path d="M12 2C6.48 2 2 6.58 2 12.26c0 4.52 2.87 8.35 6.84 9.7.5.1.68-.22.68-.49 0-.24-.01-.87-.01-1.71-2.78.62-3.37-1.37-3.37-1.37-.45-1.18-1.11-1.5-1.11-1.5-.91-.64.07-.63.07-.63 1 .07 1.53 1.06 1.53 1.06.9 1.57 2.36 1.12 2.94.86.09-.67.35-1.12.63-1.38-2.22-.26-4.55-1.14-4.55-5.07 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.3.1-2.71 0 0 .84-.27 2.75 1.05a9.3 9.3 0 0 1 5 0c1.91-1.32 2.75-1.05 2.75-1.05.55 1.41.2 2.45.1 2.71.64.72 1.03 1.63 1.03 2.75 0 3.94-2.34 4.8-4.57 5.06.36.32.68.94.68 1.9 0 1.37-.01 2.47-.01 2.81 0 .27.18.6.69.49A10.04 10.04 0 0 0 22 12.26C22 6.58 17.52 2 12 2z" fill="currentColor"></path></svg>
      </a>
      <a aria-label="Professional Network" className={`${box} rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors`} href="https://linkedin.com/in/jstnflknr" rel="noopener" target="_blank">
        <svg viewBox="0 0 24 24" aria-hidden="true" className={icon}><path d="M6.5 9H4V20h2.5V9zM5.2 3.8A1.6 1.6 0 1 0 5.2 7a1.6 1.6 0 0 0 0-3.2zM20 20h-2.5v-5.6c0-1.6-.6-2.6-2-2.6-1.1 0-1.7.7-2 1.4-.1.3-.1.7-.1 1.1V20H11V9h2.4v1.5c.4-.7 1.3-1.7 3.2-1.7 2.3 0 4 1.5 4 4.8V20z" fill="currentColor"></path></svg>
      </a>
      <Link to="/contact" aria-label="Send Email" className={`${box} rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors`}>
        <span className={`material-symbols-outlined ${glyph}`}>mail</span>
      </Link>
    </>
  )
}

export function Layout() {
  const location = useLocation()
  const lenis = useLenis()
  const [theme, setTheme] = useState<Theme>(currentTheme)

  function toggleTheme() {
    const next: Theme = theme === 'light' ? 'dark' : 'light'
    applyTheme(next)
    setTheme(next)
  }

  useEffect(() => {
    if (lenis) {
      lenis.resize()
      lenis.scrollTo(0, { immediate: true, force: true })
    } else {
      window.scrollTo(0, 0)
    }
  }, [location.pathname, lenis])

  return (
    <>
      <nav aria-label="Primary" className="hidden md:flex fixed inset-y-0 left-0 z-50 w-[var(--nav-width)] flex-col items-center border-r border-outline-variant/40 bg-surface-container-lowest py-5">
        <Link to="/" aria-label="Justin Faulkner, home" className="mb-6 shrink-0">
          <img src="/images/jafaulkner-monogram.webp" alt="" width={192} height={154} className="h-[var(--nav-mark)] w-[var(--nav-mark)] object-contain" />
        </Link>
        <div className="flex w-full flex-1 flex-col items-center gap-2 px-3">
          {navItems.map((item) => {
            const active = isActive(location.pathname, item.path)
            return (
              <Link
                key={item.path}
                to={item.path}
                aria-current={active ? 'page' : undefined}
                className={`flex w-full flex-col items-center gap-1 rounded-2xl px-2 py-3 transition-colors ${
                  active
                    ? 'bg-surface-container-highest text-on-surface'
                    : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                }`}
              >
                <span aria-hidden="true" className={`material-symbols-outlined text-[length:var(--nav-icon)] ${active ? 'text-primary-fixed-dim' : ''}`}>{item.icon}</span>
                <span className="font-label-tech text-[length:var(--nav-label)] leading-none">{item.label}</span>
              </Link>
            )
          })}
        </div>
        <div className="flex shrink-0 flex-col items-center gap-4">
          <div className="flex flex-col items-center gap-3">
            <SocialLinks large />
          </div>
          <ThemeToggle large theme={theme} onToggle={toggleTheme} />
        </div>
      </nav>

      <header className="fixed top-0 left-0 right-0 md:left-[var(--nav-width)] z-40 bg-surface-container-lowest/80 backdrop-blur-xl shadow-[0_1px_8px_var(--header-shadow)]">
        <div className="h-16 md:h-20 max-w-[1280px] mx-auto px-margin-mobile md:px-margin flex items-center justify-between gap-space-sm">
          <Link to="/" className="flex items-center gap-space-sm min-w-0">
            <img src="/images/jafaulkner-monogram.webp" alt="" width={192} height={154} className="md:hidden h-9 w-9 shrink-0 object-contain" />
            <div className="flex flex-col min-w-0">
              <span className="font-headline-sm text-headline-sm tracking-tight text-on-surface leading-tight truncate">Justin Faulkner</span>
              <span className="hidden sm:block font-label-tech text-label-tech text-on-surface-variant truncate">Software Engineer | .NET, Payments &amp; Systems</span>
            </div>
          </Link>
          <div className="flex items-center gap-space-xs shrink-0 md:hidden">
            <SocialLinks />
            <ThemeToggle theme={theme} onToggle={toggleTheme} />
          </div>
        </div>
      </header>

      <div className="md:pl-[var(--nav-width)]">
        <div key={pageFocusKey(location.pathname)} className="page-focus">
        <main className="w-full min-w-0 pt-16 md:pt-20 bg-background min-h-[calc(100vh-140px)]">
          <Outlet />
        </main>
        <footer className="w-full bg-surface-container-lowest mt-space-xl pb-24 md:pb-0">
          <div className="max-w-[1280px] mx-auto px-margin-mobile md:px-margin pt-space-lg pb-space-lg flex flex-col md:flex-row items-center justify-between gap-gutter">
            <div className="flex items-center gap-space-sm">
              <span className="font-label-tech text-label-tech text-on-surface-variant">© 2026 Justin Faulkner. All rights reserved.</span>
              <span className="hidden md:inline font-label-tech text-label-tech text-outline" aria-hidden="true">/</span>
              <Link to="/portal" className="hidden md:inline font-label-tech text-label-tech text-on-surface-variant hover:text-primary-fixed-dim transition-colors">
                Client portal
              </Link>
            </div>
            <div className="flex items-center gap-space-md">
              <Link to="/contact" className="group relative inline-flex items-center gap-2 overflow-hidden rounded-full border border-primary bg-background px-4 py-2 text-on-surface focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary">
                <span aria-hidden="true" className="contact-sheen pointer-events-none absolute inset-y-0 left-0 w-2/5"></span>
                <span className="relative font-label-tech text-label-tech">Get in touch</span>
                <span className="contact-arrow relative material-symbols-outlined text-[16px] text-primary/45 transition duration-300 group-hover:translate-x-0.5 group-hover:text-primary-fixed">arrow_forward</span>
              </Link>
            </div>
          </div>
        </footer>
        </div>
      </div>

      <nav aria-label="Primary" className="md:hidden fixed inset-x-0 bottom-0 z-50 grid grid-cols-4 border-t border-outline-variant/40 bg-surface-container-lowest/95 backdrop-blur-xl px-1 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]">
        {navItems.map((item) => {
          const active = isActive(location.pathname, item.path)
          return (
            <Link
              key={item.path}
              to={item.path}
              aria-current={active ? 'page' : undefined}
              className={`flex flex-col items-center gap-0.5 rounded-xl py-1 ${active ? 'text-primary' : 'text-on-surface-variant'}`}
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[18px]">{item.icon}</span>
              <span className="font-label-tech text-[10px] leading-none">{item.label}</span>
            </Link>
          )
        })}
      </nav>
    </>
  )
}
