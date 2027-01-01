import { defineConfig, type Plugin } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { heroBlueprint } from './src/heroBlueprint.ts'

function preloadHero(): Plugin {
  return {
    name: 'preload-hero',
    transformIndexHtml(html) {
      if (html.includes('imagesrcset="')) return html
      const marker = '<meta content="width=device-width, initial-scale=1.0" name="viewport" />'
      const link = `<link rel="preload" as="image" type="image/avif" imagesrcset="${heroBlueprint.avif}" imagesizes="${heroBlueprint.sizes}" fetchpriority="high" />`
      return html.replace(marker, `${marker}\n  ${link}`)
    },
  }
}

function assetText(source: string | Uint8Array): string {
  return typeof source === 'string' ? source : new TextDecoder().decode(source)
}

function inlineCss(): Plugin {
  return {
    name: 'inline-css',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const htmlName = Object.keys(bundle).find((name) => name.endsWith('.html'))
      if (!htmlName) return
      const htmlAsset = bundle[htmlName]
      if (htmlAsset.type !== 'asset') return

      let html = assetText(htmlAsset.source)
      let inlined = 0
      for (const file of Object.values(bundle)) {
        if (file.type !== 'asset' || !file.fileName.endsWith('.css')) continue
        const href = `/${file.fileName}`
        const pattern = new RegExp(`<link[^>]*href="${href.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*>\\s*`)
        if (!pattern.test(html)) continue
        const css = assetText(file.source).replace(/<\/style/gi, '<\\/style')
        html = html.replace(pattern, () => `<style>${css}</style>\n`)
        delete bundle[file.fileName]
        inlined += 1
      }
      if (inlined === 0) {
        this.error('inline-css: the document stylesheet was not inlined, so it would stay render-blocking.')
      }
      htmlAsset.source = html
    },
  }
}

export default defineConfig({
  css: {
    // Keep Vite from walking up to a parent PostCSS/Tailwind 3 config.
    postcss: {},
  },
  plugins: [tailwindcss(), react(), preloadHero(), inlineCss()],
})
