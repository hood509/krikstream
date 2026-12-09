import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// En dev, les appels /api partent vers le serveur KrikStream local.
// En production, le reverse proxy fait la même chose.
const serveur = process.env.KRIKSTREAM_SERVER ?? 'http://localhost:8096';

const proxy = {
    '/api': {
        target: serveur,
        changeOrigin: true,
        rewrite: (path: string) => path.replace(/^\/api/, '')
    }
};

export default defineConfig({
    plugins: [react()],
    server: { proxy },
    preview: { proxy },
    build: { sourcemap: false }
});
