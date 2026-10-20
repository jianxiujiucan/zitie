import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

/**
 * 前端端口 8000（被占用时 Vite 会自动往后找：8001、8002…），接口端口默认 8001。
 * 注意：8001 正好是接口端口，若 8000 被占用且接口还没起来，Vite 可能抢到 8001
 * 导致 Node 服务启动失败——遇到这种情况先腾出 8000，或给接口换端口（PORT 环境变量）。
 */
const WEB_PORT = Number(process.env.WEB_PORT || 8000);
const API_PORT = process.env.API_PORT || process.env.PORT || 8001;

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: WEB_PORT,
    proxy: {
      '/api': {
        target: `http://localhost:${API_PORT}`,
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    chunkSizeWarningLimit: 1500,
  },
});
