interface TickerPickerProps {
  universe: string[]
  heldTickers: string[]
  activeTicker?: string
  onSelect: (ticker: string) => void
}

export function TickerPicker({ universe, heldTickers, activeTicker, onSelect }: TickerPickerProps) {
  return (
    <div role="group" aria-label="Select a ticker" className="flex justify-between gap-5 overflow-x-auto">
      {universe.map(ticker => (
        <button key={ticker} type="button" aria-pressed={ticker === activeTicker}
          title={heldTickers.includes(ticker) ? 'In paper portfolio' : ticker}
          onClick={() => onSelect(ticker)}
          className="shrink-0 cursor-pointer border-b-2 border-transparent py-2.5 font-mono text-[13px] text-muted-foreground hover:text-foreground focus-visible:-outline-offset-2 aria-pressed:border-foreground aria-pressed:text-foreground">
          {ticker}
        </button>
      ))}
    </div>
  )
}
