import type { ReactNode } from 'react'

const links = { thesis: 'Analysis', explainer: 'Explainer', feed: 'Test a claim', shocks: 'Shock suite', portfolio: 'Portfolio' }

export function SiteHeader({ children }: { children?: ReactNode }) {
  return (
    <header className="border-b bg-background">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b py-3">
          <h1 className="text-lg font-semibold tracking-tight">Signal in the Noise</h1>
          <nav aria-label="Sections" className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground sm:gap-x-6 sm:text-sm">
            {Object.entries(links).map(([id, label]) => (
              <a key={id} href={'#' + id} className="hover:text-foreground hover:underline">{label}</a>
            ))}
          </nav>
        </div>
        {children}
      </div>
    </header>
  )
}
