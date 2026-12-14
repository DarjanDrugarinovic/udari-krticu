import { defineConfig } from 'vite'
import mkcert from 'vite-plugin-mkcert'

// https je obavezan za WebXR kada se stranica otvara sa druge masine (Quest),
// zato mkcert pravi lokalni sertifikat. host: true otvara server na mrezi.
export default defineConfig(({ command }) => ({
    // Relativne putanje: igra radi i na GitHub Pages (https://<nalog>.github.io/<repo>/).
    base: './',
    server: { https: true, host: true, port: 8000 },
    preview: { https: true, host: true, port: 8000 },
    // Sertifikat treba samo lokalnom serveru, ne i build-u (GitHub Pages ima svoj https).
    plugins: command === 'serve' ? [ mkcert() ] : [],
    // Babylon.js je velika biblioteka, pa je upozorenje o velicini fajla ocekivano.
    build: { chunkSizeWarningLimit: 10000 },
}))
