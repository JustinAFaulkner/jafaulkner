// Rebuilds the public images from the masters in design/images.
// Run with sharp on NODE_PATH:
//   npm install --prefix "$TEMP/sharp-run" sharp
//   $env:SHARP_PACKAGE_JSON = "$TEMP/sharp-run/node_modules/sharp/package.json"
//   node scripts/images/optimize.mjs
import { createRequire } from 'node:module'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(process.env.SHARP_PACKAGE_JSON ?? import.meta.url)
const sharp = require('sharp')

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const masters = path.join(root, 'design/images')
const out = path.join(root, 'public/images')

await mkdir(out, { recursive: true })

async function write(pipeline, file) {
  const dest = path.join(out, file)
  const info = await pipeline.toFile(dest)
  console.log(`${file}\t${info.width}x${info.height}\t${(info.size / 1024).toFixed(1)} KiB`)
}

const blueprint = path.join(masters, 'Violet_geometric_blueprint_on_transparency.png')
const portrait = path.join(masters, 'justin-faulkner.jpg')
const monogram = path.join(masters, 'jafaulkner-monogram-accurate.png')

for (const width of [836, 1200, 1672]) {
  const resized = () => sharp(blueprint).resize({ width, withoutEnlargement: true })
  await write(resized().webp({ quality: 72, alphaQuality: 90, effort: 6 }), `hero-blueprint-${width}.webp`)
  await write(resized().avif({ quality: 50, effort: 4 }), `hero-blueprint-${width}.avif`)
}

for (const width of [362, 724, 819]) {
  const resized = () => sharp(portrait).resize({ width, withoutEnlargement: true })
  await write(resized().webp({ quality: 78, effort: 6 }), `justin-faulkner-${width}.webp`)
  await write(resized().avif({ quality: 52, effort: 4 }), `justin-faulkner-${width}.avif`)
}

await write(
  sharp(monogram).resize({ width: 192, withoutEnlargement: true }).webp({ quality: 90, alphaQuality: 100, effort: 6 }),
  'jafaulkner-monogram.webp',
)
