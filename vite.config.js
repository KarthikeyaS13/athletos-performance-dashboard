import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// Shared links need the full address of the preview image. Vercel provides its own address.
const siteAddress = process.env.SITE_URL
const vercelAddress = process.env.VERCEL_PROJECT_PRODUCTION_URL
const siteUrl = siteAddress ? siteAddress.replace(/\/+$/, '') : vercelAddress ? `https://${vercelAddress}` : ''

// Fills in serviceWorker.js with the files the app needs to start, and a version that changes with them.
const serviceWorker = () => ({
  name: 'service-worker',
  apply: 'build',
  enforce: 'post',
  generateBundle(_, bundle) {
    const shell = new Set(['/'])
    const add = (file) => {
      const chunk = bundle[file]
      if (!chunk || shell.has(`/${file}`)) return
      shell.add(`/${file}`)
      chunk.imports?.forEach(add)
      chunk.viteMetadata?.importedCss.forEach(add)
    }
    Object.values(bundle).filter((chunk) => chunk.isEntry).forEach((chunk) => add(chunk.fileName))
    // Opened when there is no connection, so it cannot be fetched at that moment
    Object.values(bundle).filter((chunk) => /pages\/Unreachable/.test(chunk.facadeModuleId ?? '')).forEach((chunk) => add(chunk.fileName))
    const files = [...shell]
    const version = createHash('sha256').update(Object.keys(bundle).sort().join()).digest('hex').slice(0, 12)
    const source = readFileSync(new URL('./src/serviceWorker.js', import.meta.url), 'utf8')
      .replace("'__VERSION__'", JSON.stringify(version))
      .replace("'__SHELL__'", JSON.stringify(files))
    this.emitFile({ type: 'asset', fileName: 'sw.js', source })
  },
})

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    serviceWorker(),
    { name: 'site-url', transformIndexHtml: (html) => html.replaceAll('%SITE_URL%', siteUrl) },
  ],
  server: {
    proxy: { '/api': `http://localhost:${process.env.API_PORT ?? 3000}` },
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{js,jsx}'],
    setupFiles: ['./src/test/setup.js'],
    restoreMocks: true,
  },
})
