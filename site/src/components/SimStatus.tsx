/**
 * Shown while a simulation runs. Meanwhile the page sets `data-rough` and its predicted numbers
 * pulse (theme.css); steady orange numbers always mean final. Nothing shows when the result came from the
 * cache.
 */
export function SimStatus({
  running,
  className = 'ml-3',
  hint = 'you can keep clicking',
  reserve = false,
}: {
  running: boolean
  className?: string
  /** Says the pulsing numbers still work: clicks while simulating start a new run. */
  hint?: string
  /** Keep its space while idle (hidden), so the page never moves when it appears. */
  reserve?: boolean
}) {
  if (!running && !reserve) return null
  return (
    <span
      // Idle on a narrow screen it would wrap to a blank line of its own, so it takes no space there.
      className={`${className} ${running ? '' : 'invisible max-sm:hidden'} inline-flex items-baseline gap-1.5 whitespace-nowrap text-base`}
      role={running ? 'status' : undefined}
      aria-hidden={running ? undefined : true}
    >
      <span className="sim-pulse inline-block size-2.5 self-center rounded-full bg-accent" />
      <span className="font-semibold text-accent" data-keep-accent>
        Simulating changes…
      </span>
      <span className="text-sm text-ink-2">{hint}</span>
    </span>
  )
}
