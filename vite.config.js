import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { chat } from './api/chat.js'

function installChat(server) {
  const env = loadEnv(server.config.mode, server.config.envDir, 'GEMINI_')
  server.middlewares.use('/api/chat', (req, res, next) => chat(req, res, env).catch(next))
}

export default defineConfig({
  plugins: [react(), {
    name: 'promofy-chat',
    configureServer: installChat,
    configurePreviewServer: installChat,
  }],
  server: { host: '0.0.0.0' },
})
