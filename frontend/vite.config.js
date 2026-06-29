import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'fs'
import path from 'path'

const CERT_DIR = path.resolve(__dirname, '../backend/certs')
const certExists = fs.existsSync(path.join(CERT_DIR, 'cert.pem'))

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: 'dev.gcp.net',
    port: 5173,
    ...(certExists && {
      https: {
        cert: fs.readFileSync(path.join(CERT_DIR, 'cert.pem')),
        key:  fs.readFileSync(path.join(CERT_DIR, 'key.pem')),
      },
    }),
  },
})
