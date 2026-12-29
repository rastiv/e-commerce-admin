// Draws the pictures of the demo products into client/public/demo, one file
// for each drawing and color that a product uses. The files are committed:
// run `pnpm run db:draw` after a change to the drawings or the products.
//
// They are static files and not in R2, as those are free and do not reach
// the Worker.
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { drawSvg } from '../seed/illustrations.ts'
import { seedProducts } from '../seed/products.ts'

const folder = path.join(
  import.meta.dirname,
  '..',
  '..',
  'client',
  'public',
  'demo',
)
mkdirSync(folder, { recursive: true })
// Only the pictures, in case one is no longer used
for (const file of readdirSync(folder)) {
  if (file.endsWith('.svg')) rmSync(path.join(folder, file))
}

const files = new Map(
  seedProducts.flatMap(({ images }) =>
    images.map(({ key, drawing, color }) => [
      path.basename(key),
      drawSvg(drawing, color),
    ]),
  ),
)
for (const [file, svg] of files) writeFileSync(path.join(folder, file), svg)
console.log(`Drew ${files.size} pictures in ${folder}`)
