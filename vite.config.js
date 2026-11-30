import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'
import { execSync } from 'child_process'

// 构建版本号(M0-13):提交 SHA + 构建时间,注入各页 <meta> 便于线上定位版本
function buildVersion() {
  let sha = 'unknown'
  try { sha = execSync('git rev-parse --short HEAD').toString().trim() } catch (e) {}
  return `${sha} @ ${new Date().toISOString()}`
}

const SITE = 'https://chein.ink'
const JSON_LD = JSON.stringify({
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      name: '城瘾',
      legalName: '上海城瘾科技有限公司',
      url: SITE,
      logo: SITE + '/apple-touch-icon.png',
    },
    {
      '@type': 'WebSite',
      name: '城瘾',
      url: SITE,
      inLanguage: 'zh-CN',
    },
  ],
})

function injectBuildVersion() {
  const version = buildVersion()
  return {
    name: 'inject-build-version',
    transformIndexHtml(html, ctx) {
      const extras = [`  <meta name="build-version" content="${version}" />`]
      const relFile = (ctx && ctx.filename) ? ctx.filename.split('/').pop() : ''
      if (relFile && !html.includes('rel="canonical"')) {
        const canonicalUrl = relFile === 'index.html' ? `${SITE}/` : `${SITE}/${relFile}`
        extras.push(`  <link rel="canonical" href="${canonicalUrl}" />`)
      }
      if (!html.includes('property="og:image"')) {
        extras.push(
          `  <meta property="og:image" content="${SITE}/og.jpg" />`,
          `  <meta property="og:image:width" content="1200" />`,
          `  <meta property="og:image:height" content="630" />`,
          `  <meta name="twitter:card" content="summary_large_image" />`,
          `  <meta name="twitter:image" content="${SITE}/og.jpg" />`,
        )
      }
      if (!html.includes('apple-touch-icon')) {
        extras.push(`  <link rel="apple-touch-icon" href="/apple-touch-icon.png" />`)
      }
      if (!html.includes('favicon.ico')) {
        extras.push(`  <link rel="icon" href="/favicon.ico" sizes="32x32" />`)
      }
      if (!html.includes('application/ld+json')) {
        extras.push(`  <script type="application/ld+json">${JSON_LD}</script>`)
      }
      return html.replace('</head>', extras.join('\n') + '\n</head>')
    },
  }
}

export default defineConfig({
  plugins: [react(), injectBuildVersion()],
  build: {
    rollupOptions: {
      output: {
        // 大库和大数据各自成块：只有用到的页面才下载，改了页面代码也不会让它们的缓存失效
        manualChunks(id) {
          if (id.includes('node_modules/three')) return 'vendor-three'
          if (id.includes('node_modules/maplibre-gl')) return 'vendor-maplibre'
          if (id.includes('node_modules/leaflet')) return 'vendor-leaflet'
          if (id.includes('node_modules/qrcode')) return 'vendor-qrcode'
          if (id.endsWith('src/topicmap/routes.json')) return 'data-routes'
        },
      },
      input: {
        main: resolve(__dirname, 'index.html'),
        ip: resolve(__dirname, 'ip.html'),
        apps: resolve(__dirname, 'capabilities.html'),
        build: resolve(__dirname, 'build.html'),
        about: resolve(__dirname, 'about.html'),
        d20: resolve(__dirname, 'd20.html'),
        labs: resolve(__dirname, 'labs.html'),
        workspace: resolve(__dirname, 'workspace.html'),
        privacy: resolve(__dirname, 'privacy.html'),
        terms: resolve(__dirname, 'terms.html'),
        presetLife: resolve(__dirname, 'preset-life.html'),
        notFound: resolve(__dirname, '404.html'),
        login: resolve(__dirname, 'login.html'),
        register: resolve(__dirname, 'register.html'),
        reset: resolve(__dirname, 'reset.html'),
        topics: resolve(__dirname, 'topics.html'),
        topic: resolve(__dirname, 'topic.html'),
        topicMap: resolve(__dirname, 'topic-map.html'),
        pass: resolve(__dirname, 'pass.html'),
        checkout: resolve(__dirname, 'checkout.html'),
        payment: resolve(__dirname, 'payment.html'),
        orders: resolve(__dirname, 'orders.html'),
        account: resolve(__dirname, 'account.html'),
        merchant: resolve(__dirname, 'merchant.html'),
        clubs: resolve(__dirname, 'clubs.html'),
        creators: resolve(__dirname, 'creators.html'),
        support: resolve(__dirname, 'support.html'),
        help: resolve(__dirname, 'help.html'),
      },
    },
  },
  server: {
    allowedHosts: [
      'challenges-seas-despite-editor.trycloudflare.com',
      '.trycloudflare.com',
    ],
  },
})
