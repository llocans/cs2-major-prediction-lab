import { Page, PageHeader } from '../components/Page.tsx'

/** Any address that matches no page (canvas `NotFound`). */
export function NotFoundPage() {
  return (
    <Page className="py-10 sm:py-16">
      <p
        className="num font-display text-[120px] font-bold leading-none text-ink-4"
        aria-hidden="true"
      >
        404
      </p>
      <PageHeader
        title="Page not found"
        subtitle="This page does not exist. Old links to a stage or a team still work; this one did not match anything."
      >
        <div className="flex flex-wrap gap-3">
          <a
            href="#/"
            className="inline-flex min-h-11 items-center rounded-sm bg-ink px-4 text-sm font-semibold text-paper"
          >
            Home
          </a>
          <a
            href="#/events"
            className="inline-flex min-h-11 items-center rounded-sm border border-rule-2 px-4 text-sm font-semibold"
          >
            All events
          </a>
          <a
            href="#/teams"
            className="inline-flex min-h-11 items-center rounded-sm border border-rule-2 px-4 text-sm font-semibold"
          >
            Teams
          </a>
        </div>
      </PageHeader>
    </Page>
  )
}
