import { HomeBoard } from '../components/HomeBoard.tsx'
import { SeasonRail } from '../components/HomeParts.tsx'
import { HomeValuePicks } from '../components/HomeValuePicks.tsx'
import { Page } from '../components/Page.tsx'

/**
 * The home page under its hero (`HomeTop`): the season in date order, then a calm board of three
 * columns (Live, Upcoming, Finished), and the value picks to close.
 */
export function HomePage() {
  return (
    <Page className="gap-12">
      <SeasonRail />
      <HomeBoard />
      <HomeValuePicks />
    </Page>
  )
}
