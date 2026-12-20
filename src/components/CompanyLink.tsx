import type { ReactNode } from 'react'

export function CompanyLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="underline decoration-outline-variant/50 underline-offset-[0.2em] transition-colors hover:text-primary-fixed-dim hover:decoration-primary-fixed-dim focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-fixed-dim"
    >
      {children}
    </a>
  )
}
