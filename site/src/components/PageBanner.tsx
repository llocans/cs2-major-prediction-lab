/**
 * The banner of a site-wide page (canvas `Teams`, `TrackRecordB`, `Methodology`): the latest event's
 * art under the dark layer, the page's title and one line about it.
 */
export function PageBanner(props: {
  title: string
  text: string
  art?: string
  position?: string
}) {
  const { title, text, art, position } = props
  return (
    <section className="relative overflow-hidden border-b border-rule-2 bg-banner text-banner-ink">
      {art && (
        <>
          <img
            src={`art/${art}`}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
            style={{ objectPosition: position ?? '50% 50%' }}
          />
          <div className="banner-layer absolute inset-0" />
          <div className="grain absolute inset-0" />
        </>
      )}
      <div className="relative mx-auto w-full max-w-[1400px] px-4 pt-7 pb-6 sm:px-8 sm:pt-10 sm:pb-9">
        <h1 className="font-display text-[44px] font-bold uppercase leading-[0.95] sm:text-[56px]">
          {title}
        </h1>
        <p className="mt-3 max-w-prose text-sm text-banner-ink-3 sm:text-[15px]">{text}</p>
      </div>
    </section>
  )
}
