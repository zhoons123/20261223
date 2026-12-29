import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      // 새 버전을 배포하면 서비스 워커가 자동으로 업데이트됩니다.
      registerType: 'autoUpdate',
      // 개발 서버(npm run dev)에서도 설치 테스트를 할 수 있게 합니다.
      devOptions: { enabled: true },
      // 홈 화면에 설치될 때 보이는 앱 정보
      manifest: {
        name: 'ARKive+',
        short_name: 'ARKive+',
        description: '로스트아크 모험가 관리 서비스',
        lang: 'ko',
        start_url: '/',
        display: 'standalone',
        background_color: '#f4f5f7',
        theme_color: '#1c2a40',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // 앱 화면 파일만 캐시하고, 구글 로그인·Apps Script 요청은 항상 네트워크로 보냅니다.
        globPatterns: ['**/*.{js,css,html,svg,png,ico}'],
        navigateFallbackDenylist: [/^\/__/],
      },
    }),
  ],
})
