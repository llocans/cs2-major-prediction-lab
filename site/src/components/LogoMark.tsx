/** The site's mark: a sight in the accent colour (canvas header). Decorative. */
export function LogoMark({ size = 22 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 26 26"
      aria-hidden="true"
      fill="none"
      className="shrink-0 stroke-accent"
      strokeWidth="2"
    >
      <circle cx="13" cy="13" r="9" />
      <path d="M13 1v7M13 18v7M1 13h7M18 13h7" />
    </svg>
  )
}
