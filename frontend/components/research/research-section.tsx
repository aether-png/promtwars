import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface ResearchSectionProps {
  id: string
  title: string
  description?: string
  className?: string
  children: ReactNode
}

export function ResearchSection({ id, title, description, className, children }: ResearchSectionProps) {
  const titleId = `${id}-title`
  return (
    <section
      id={id}
      aria-labelledby={titleId}
      className={cn('scroll-mt-4 border-t py-4', className)}
    >
      <header className="mb-3 space-y-1">
        <h2 id={titleId} className="text-lg font-semibold text-balance">
          {title}
        </h2>
        {description && <p className="text-sm text-muted-foreground text-pretty">{description}</p>}
      </header>
      {children}
    </section>
  )
}
