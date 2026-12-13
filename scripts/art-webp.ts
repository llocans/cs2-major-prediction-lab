/**
 * Turns a generated banner (a PNG from the local image generator, docs/art.md) into the compressed
 * WebP the site serves: `site/public/art/<event-id>.webp`. Chromium (Playwright) encodes it, so no
 * image tool needs installing. Name the file in the event's `look.banner` and record the image's
 * prompt, seed and model in docs/art.md, "Banners in the site".
 *
 * Usage: node scripts/art-webp.ts <image.png> <event-id> [--quality 0.72]
 */
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'

const [source, eventId] = process.argv.slice(2).filter((arg) => !arg.startsWith('--'))
const qualityArg = process.argv.indexOf('--quality')
const quality = qualityArg === -1 ? 0.72 : Number(process.argv[qualityArg + 1])
if (
  !source ||
  !eventId ||
  !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(eventId) ||
  !(quality > 0 && quality <= 1)
) {
  console.error('Usage: node scripts/art-webp.ts <image.png> <event-id> [--quality 0.72]')
  process.exit(1)
}

const outDir = join(import.meta.dirname, '..', 'site', 'public', 'art')
const out = join(outDir, `${eventId}.webp`)
const png = readFileSync(source).toString('base64')

const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  const webp = await page.evaluate(
    async ([data, q]) => {
      const image = new Image()
      image.src = `data:image/png;base64,${data}`
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = image.naturalWidth
      canvas.height = image.naturalHeight
      canvas.getContext('2d')?.drawImage(image, 0, 0)
      return {
        width: canvas.width,
        height: canvas.height,
        base64: canvas.toDataURL('image/webp', q).split(',')[1] ?? '',
      }
    },
    [png, quality] as const,
  )
  mkdirSync(outDir, { recursive: true })
  writeFileSync(out, Buffer.from(webp.base64, 'base64'))
  console.log(
    `${out}: ${webp.width}x${webp.height}, ${Math.round(statSync(out).size / 1024)} KB (quality ${quality})`,
  )
} finally {
  await browser.close()
}
