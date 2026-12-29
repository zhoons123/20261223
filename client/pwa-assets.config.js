import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

// public/logo.png 하나로 PWA 아이콘(64·192·512, maskable, apple-touch)을 만든다
export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: minimal2023Preset,
  images: ['public/logo.png'],
})
