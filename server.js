import express from 'express'
import compression from 'compression'
import { fileURLToPath } from 'node:url'
import handleChat from './api/chat.js'

const app = express()
const dist = fileURLToPath(new URL('./dist/', import.meta.url))
const port = Number(process.env.PORT || 3000)

app.disable('x-powered-by')
// Only trust forwarded addresses when deployed behind a known proxy chain.
if (process.env.TRUST_PROXY_HOPS) app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS))

// Keep streaming responses outside compression and the static file handler.
app.all('/api/chat', handleChat)
app.use('/api', (_req, res) => res.sendStatus(404))
app.use(compression())
app.use('/assets', express.static(dist + 'assets', { immutable: true, maxAge: '1y' }))
app.use(express.static(dist))

if (!process.env.GEMINI_API_KEY?.trim()) {
  console.warn('GEMINI_API_KEY is missing. AI Lab will return HTTP 503.')
}
app.listen(port, '0.0.0.0', () => console.log(`Promofy listening on port ${port}`))
