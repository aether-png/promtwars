import type { ReactNode } from 'react'

const SECTION_LINKS = [
  { href: '#thesis', label: 'Thesis' },
  { href: '#explainer', label: 'Explainer' },
  { href: '#feed', label: 'Test a claim' },
  { href: '#shocks', label: 'Shock suite' },
  { href: '#portfolio', label: 'Portfolio' },
]

export function SiteHeader({ children }: { children?: ReactNode }) {
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-background">
      <div className="border-b border-border bg-card">
        <p className="mx-auto max-w-7xl px-4 py-1.5 text-xs text-muted-foreground sm:px-6 lg:px-8">
          Educational research tool. Not investment advice. Paper trading only: no real money or trades.
        </p>
      </div>
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <div>
            <p className="font-mono text-[0.7rem] uppercase tracking-[0.2em] text-muted-foreground">
              AI research desk · NSE large caps
            </p>
            <h1 className="text-xl font-semibold text-balance">Signal in the Noise</h1>
          </div>
          <nav aria-label="Sections">
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {SECTION_LINKS.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        {children}
      </div>
    </header>
  )
}
