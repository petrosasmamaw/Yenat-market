import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig, loadEnv } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Dev only: serve the Vercel functions in /api through the Vite dev server,
 * so `npm run dev` runs the full site + admin locally. In production Vercel runs /api itself.
 */
const devApi = (env) => ({
  name: 'dev-api',
  apply: 'serve',
  configureServer(server) {
    // server-only secrets (no VITE_ prefix → never bundled into the browser)
    for (const [k, v] of Object.entries(env)) if (!(k in process.env)) process.env[k] = v;
    server.middlewares.use('/api', async (req, res, next) => {
      const name = req.url.split('?')[0].replace(/^\/+|\/+$/g, '');
      if (!/^[a-z-]+$/.test(name)) return next();
      try {
        const mod = await server.ssrLoadModule(path.join(__dirname, 'api', `${name}.js`));
        await mod.default(req, res);
      } catch (e) {
        if (e?.code === 'ERR_LOAD_URL' || /Failed to load url/.test(e?.message)) return next();
        console.error(e);
        res.statusCode = 500;
        res.end(JSON.stringify({ error: 'Dev API error' }));
      }
    });
  },
});

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react(), tailwindcss(), devApi(env)],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
