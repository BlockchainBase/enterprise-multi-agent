import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          // 代码分割：按需加载
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          'vendor-antd': ['antd', '@ant-design/icons'],
          'vendor-three': ['three', '@react-three/fiber', '@react-three/drei'],
          'vendor-echarts': ['echarts', 'echarts-for-react'],
        }
      }
    },
    // 启用压缩
    minify: 'terser',
    // 生成sourcemap方便调试（生产可关闭）
    sourcemap: false,
    // 分块大小限制
    chunkSizeWarningLimit: 1000,
  },
  resolve: {
    alias: { '@': path.resolve(__dirname, 'src') }
  },
  server: {
    port: 3001,
    proxy: {
      '/api': { target: 'http://localhost:8090', changeOrigin: true },
      '/ws': { target: 'ws://localhost:8090', ws: true },
      '/health': { target: 'http://localhost:8090', changeOrigin: true }
    }
  }
})
