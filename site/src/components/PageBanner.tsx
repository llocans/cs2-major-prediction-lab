/**
 * The banner of a site-wide page (canvas `Teams`, `TrackRecordB`, `Methodology`; All events too):
 * the brand's arena image (components/Brand.tsx) under the dark layer and scan lines,
 * the page's title and one line about it. One fixed height on every such page, whatever the
 * line's length, so moving between them never jumps.
 */
export function PageBanner(props: {
  title: string
  text: string
  art?: string
  position?: string
}) {
  const { title, text, art, position } = props
  return (
    <section className="top-image page-banner relative overflow-hidden bg-banner text-banner-ink">
      {art && (
        <>
          <img
            src={`art/${art}`}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
            style={{ objectPosition: position ?? '50% 50%' }}
          />
          <div className="banner-layer absolute inset-0" />
          <div className="scan absolute inset-0" />
        </>
      )}
      <div className="relative mx-auto flex h-full w-full max-w-[1400px] flex-col justify-end px-4 pb-6 sm:px-8 sm:pb-8">
        <h1 className="font-display text-[44px] font-bold uppercase leading-[0.95] sm:text-[56px]">
          {title}
        </h1>
        <p className="mt-3 line-clamp-3 max-w-[760px] text-sm text-banner-ink-3 sm:line-clamp-2 sm:text-[15px]">
          {text}
        </p>
      </div>
    </section>
  )
}
