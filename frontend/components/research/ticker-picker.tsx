import { cn } from '@/lib/utils'

interface TickerPickerProps {
  universe: string[]
  heldTickers: string[]
  activeTicker?: string
  onSelect: (ticker: string) => void
}

export function TickerPicker({ universe, heldTickers, activeTicker, onSelect }: TickerPickerProps) {
  return (
    <div role="group" aria-label="Select a ticker to analyze" className="flex gap-2 overflow-x-auto pb-1">
      {universe.map((ticker) => {
        const isActive = ticker === activeTicker
        const isHeld = heldTickers.includes(ticker)
        return (
          <button
            key={ticker}
            type="button"
            aria-pressed={isActive}
            onClick={() => onSelect(ticker)}
            className={cn(
              'flex shrink-0 items-center gap-2 rounded-md border px-3 py-1.5 font-mono text-sm transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
              isActive
                ? 'border-primary bg-primary/10 text-primary'
                : 'border-border text-muted-foreground hover:text-foreground',
            )}
          >
            {ticker}
            {isHeld && (
              <span className="text-[0.65rem] uppercase tracking-wide text-muted-foreground" title="Included in the paper portfolio">
                paper
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
