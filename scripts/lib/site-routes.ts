/**
 * Every page of the built site, found the way a visitor finds them: the links on the home page
 * (header, event list, footer), then each event's tabs in its banner. Used by the UI audit and the
 * README screenshots, so a new event or page needs no list kept by hand.
 */
import type { Page } from 'playwright'

const hrefs = (page: Page, selector: string) =>
  page.$$eval(selector, (links) => links.map((a) => a.getAttribute('href') ?? '#/'))

export async function siteRoutes(page: Page, base: string): Promise<string[]> {
  await page.goto(base)
  await page.waitForSelector('header a[href^="#/"]')
  const routes = new Set(['#/', ...(await hrefs(page, 'a[href^="#/"]'))])
  for (const overview of [...routes].filter((r) => /^#\/e\/[^/]+\/$/.test(r))) {
    await page.goto(`${base}${overview}`)
    await page.waitForSelector('nav[aria-label="Event"] a')
    for (const tab of await hrefs(page, 'nav[aria-label="Event"] a')) routes.add(tab)
    // The Accuracy tab's stage rows open in the page (`?stage=`): each opened one is a page too.
    const accuracy = [...routes].find((r) => r === `${overview}accuracy`)
    if (!accuracy) continue
    await page.goto(`${base}${accuracy}`)
    await page.waitForSelector('button[data-stage]')
    const stages = await page.$$eval('button[data-stage]', (rows) =>
      rows.map((row) => row.getAttribute('data-stage') ?? ''),
    )
    for (const stage of stages) routes.add(`${accuracy}?stage=${stage}`)
  }
  // Track record's event rows open in the page (`?event=`), like the stage rows above.
  if (routes.has('#/track-record')) {
    await page.goto(`${base}#/track-record`)
    await page.waitForSelector('button[data-event]')
    const events = await page.$$eval('button[data-event]', (rows) =>
      rows.map((row) => row.getAttribute('data-event') ?? ''),
    )
    for (const event of events) routes.add(`#/track-record?event=${event}`)
  }
  // A team's panel opens over the Teams list: the first team stands for all of them.
  if (routes.has('#/teams')) {
    await page.goto(`${base}#/teams`)
    await page.waitForSelector('a[href^="#/teams/"]')
    const [team] = await hrefs(page, 'a[href^="#/teams/"]')
    if (team) routes.add(team)
  }
  // The Not found page, through an address that matches nothing.
  routes.add('#/not-found')
  return [...routes]
}
