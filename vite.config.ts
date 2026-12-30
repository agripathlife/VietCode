import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    // Đường dẫn tương đối để build và deploy thẳng lên GitHub Pages không lỗi asset
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'prompt',
        includeAssets: [
          'favicon.ico',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: {
          id: './',
          lang: 'vi',
          name: 'VNCODE',
          short_name: 'VNCODE',
          categories: ['development', 'education', 'utilities'],
          description:
            'Trình soạn thảo mã nguồn bằng tiếng Việt có dấu chạy client-side, chuyển mã sang HTML/CSS/JS, JavaScript, Python, Rust, C, C++ và xem song song 2 chiều cho 9 ngôn ngữ.',
          theme_color: '#14151a',
          background_color: '#14151a',
          display: 'standalone',
          start_url: './',
          scope: './',
          shortcuts: [
            {
              name: 'Mở trình soạn thảo',
              short_name: 'Soạn mã',
              description: 'Mở ngay không gian lập trình tiếng Việt',
              url: './',
              icons: [{ src: './pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
            },
          ],
          icons: [
            {
              src: './pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: './pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: './pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          // Chỉ precache lõi ứng dụng; tách các worker ngôn ngữ nặng (ts/css/html/json ~15.7 MB) sang CacheFirst khi dùng tới
          maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2,ttf,wasm}'],
          globIgnores: [
            '**/ts.worker-*.js',
            '**/css.worker-*.js',
            '**/html.worker-*.js',
            '**/json.worker-*.js',
            '**/assets/aistudio/**',
            '**/libs/**',
          ],
          runtimeCaching: [
            {
              urlPattern: /\/assets\/(?:ts|css|html|json)\.worker-.*\.js$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'vncode-monaco-workers-v1',
                expiration: {
                  maxEntries: 12,
                  maxAgeSeconds: 60 * 60 * 24 * 90,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              // Cache Pyodide WebAssembly sau lần tải đầu để chạy Python mượt hơn khi mất mạng
              urlPattern: /^https:\/\/cdn\.jsdelivr\.net\/pyodide\/v0\.26\.4\/full\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'vncode-pyodide-v0264',
                expiration: {
                  maxEntries: 60,
                  maxAgeSeconds: 60 * 60 * 24 * 90,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              // Cache các gói học tập (p5.js, Tone.js...) sau lần nạp đầu để chạy 100% offline
              urlPattern: /\/libs\/.*\.js$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'vncode-learning-packs-v1',
                expiration: {
                  maxEntries: 20,
                  maxAgeSeconds: 60 * 60 * 24 * 120,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          // Tắt SW ở chế độ dev để tránh chặn module worker của Monaco khi chạy qua proxy;
          // bản build production (dist/) vẫn kích hoạt PWA offline đầy đủ.
          enabled: false,
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
