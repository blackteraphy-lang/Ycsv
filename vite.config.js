import { defineConfig, loadEnv } from 'vite';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';

// Cabeçalho e rodapé comuns: <!--cabecalho--> e <!--rodape--> em cada página.
const partials = () => ({
  name: 'partials',
  transformIndexHtml(html) {
    const ler = (n) => readFileSync(resolve(import.meta.dirname, `src/partials/${n}.html`), 'utf8');
    return html.replace('<!--cabecalho-->', ler('cabecalho')).replace('<!--rodape-->', ler('rodape'));
  },
});

// Várias páginas: o site e os formulários do sócio.
// No `npm run dev`, /api/assinatura roda aqui mesmo (na Vercel é uma função).
// Para testar o envio de verdade, crie um .env.local com AUTENTIQUE_TOKEN e SECRETARIA_EMAIL.
const apiLocal = (env) => ({
  name: 'api-local',
  configureServer(server) {
    server.middlewares.use('/api/assinatura', async (req, res) => {
      try {
        const chunks = [];
        for await (const c of req) chunks.push(c);
        const request = new Request(`http://localhost${req.originalUrl}`, {
          method: req.method,
          headers: req.headers,
          body: req.method === 'POST' ? Buffer.concat(chunks) : undefined,
        });
        const { tratar } = await server.ssrLoadModule('/api/assinatura.js');
        const r = await tratar(request, { ...process.env, ...env });
        res.statusCode = r.status;
        r.headers.forEach((v, k) => res.setHeader(k, v));
        res.end(Buffer.from(await r.arrayBuffer()));
      } catch (e) {
        res.statusCode = 500;
        res.end(String(e));
      }
    });
  },
});

export default defineConfig(({ mode }) => ({
  plugins: [partials(), apiLocal(loadEnv(mode, process.cwd(), ''))],
  build: {
    rollupOptions: {
      input: {
        site: resolve(import.meta.dirname, 'index.html'),
        formularios: resolve(import.meta.dirname, 'formularios/index.html'),
        socio: resolve(import.meta.dirname, 'formularios/socio/index.html'),
        embarcacao: resolve(import.meta.dirname, 'formularios/embarcacao/index.html'),
        portal: resolve(import.meta.dirname, 'portal/index.html'),
        secretaria: resolve(import.meta.dirname, 'secretaria/index.html'),
      },
    },
  },
}));
