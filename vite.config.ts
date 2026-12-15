import path from 'path';
import { defineConfig, loadEnv, type Plugin, type ViteDevServer } from 'vite';
import react from '@vitejs/plugin-react';

const localApi = (): Plugin => ({
  name: 'local-api',
  configureServer(server: ViteDevServer) {
    server.middlewares.use(async (req, res, next) => {
      const url = req.url || '';
      const image = url.match(/^\/i\/([^/?#]+)/);
      if (image) req.url = `/api/img?id=${image[1]}`;
      if (!req.url!.startsWith('/api/')) return next();
      const name = req.url!.slice(5).split(/[/?#]/)[0];
      if (!/^[a-z]+$/.test(name)) return next();
      try {
        const mod = await server.ssrLoadModule(`/api/${name}.js`);
        await mod.default(req, res);
      } catch (e) {
        res.statusCode = 404;
        res.end(JSON.stringify({ error: 'Not found' }));
      }
    });
  },
});

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  Object.assign(process.env, env);
  return {
    server: {
      port: 3000,
      host: '0.0.0.0',
    },
    plugins: [react(), localApi()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      }
    }
  };
});
