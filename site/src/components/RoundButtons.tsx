/** Phone brackets show one round at a time: these pick it (44 px, design.md "Phone"). */
export function RoundButtons(props: {
  rounds: Array<{ round: number; text: string; label: string }>
  selected: number
  onSelect: (round: number) => void
}) {
  const { rounds, selected, onSelect } = props
  return (
    // A fieldset would need a visible legend; the buttons are a plain group with a word before them.
    // biome-ignore lint/a11y/useSemanticElements: see above.
    <div role="group" aria-label="Round" className="mb-3 flex flex-wrap items-center gap-1.5">
      <span className="mr-1 text-[13px] text-ink-3" aria-hidden="true">
        Round
      </span>
      {rounds.map(({ round, text, label }) => (
        <button
          key={round}
          type="button"
          aria-label={label}
          aria-pressed={round === selected}
          onClick={() => onSelect(round)}
          className={`num h-11 min-w-11 rounded-md border px-3 text-base font-semibold ${
            round === selected ? 'border-ink bg-ink text-paper' : 'border-rule-2 text-ink-2'
          }`}
        >
          {text}
        </button>
      ))}
    </div>
  )
}
