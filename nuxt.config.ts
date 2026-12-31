export default defineNuxtConfig({
  ssr: false,
  devtools: { enabled: false },
  compatibilityDate: '2025-05-01',
  modules: ['@pinia/nuxt'],
  // On macOS, watching large dependency trees can exhaust the native watcher
  // descriptors; subsequent esbuild child-process launches then fail with
  // EBADF. Polling avoids opening one native descriptor per watched path.
  watchers: { chokidar: { usePolling: true, interval: 1000 } },
  vite: { server: { watch: { usePolling: true, interval: 1000 } } },
  css: ['~/assets/css/main.css', '~/assets/css/feed.css', 'katex/dist/katex.min.css'],
  components: [{ path: '~/components', pathPrefix: false }],
  runtimeConfig: {
    public: {
      // Тот же бэкенд, что у мобильного приложения — данные общие. Дефолт —
      // локальный бэкенд для разработки; в проде задаётся через переменную
      // окружения NUXT_PUBLIC_API_BASE (реальный HTTPS-домен).
      apiBase: import.meta.env.NUXT_PUBLIC_API_BASE || 'http://localhost:8000/api',
    },
  },
  app: {
    head: {
      title: 'Chatra',
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
      ],
      link: [
        { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' },
        { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/favicon-icon.png' },
        { rel: 'apple-touch-icon', sizes: '180x180', href: '/favicon-icon.png' },
      ],
    },
    pageTransition: { name: 'page' },
  },
  typescript: { strict: false, typeCheck: false },
})
