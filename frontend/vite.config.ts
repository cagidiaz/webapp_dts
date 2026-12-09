import { execFileSync } from 'node:child_process'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import basicSsl from '@vitejs/plugin-basic-ssl'

const isHttps = process.env.HTTPS === 'true' || process.env.npm_lifecycle_event === 'dev:https';

function getRevision(configuredRevision?: string): string | null {
  if (configuredRevision?.trim()) return configuredRevision.trim()
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim() || null
  } catch {
    return null
  }
}

export default defineConfig(({ mode }) => ({
  define: {
    __PULSE_BUILD__: JSON.stringify({
      date: new Date().toISOString(),
      revision: getRevision(loadEnv(mode, process.cwd(), 'VITE_APP_REVISION').VITE_APP_REVISION),
    }),
  },
  plugins: [
    react(),
    tailwindcss(),
    ...(isHttps ? [basicSsl()] : []),
  ],
  server: {
    port: 5173,
    allowedHosts: ['jubilant-comrade-thrift.ngrok-free.dev', '.ngrok-free.dev'],
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
}))
