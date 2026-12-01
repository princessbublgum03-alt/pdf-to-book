import express from 'express';
import path from 'node:path';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const INDEX_HTML = path.join(__dirname, 'index.html');
const THEME_CSS = path.join(__dirname, 'gothic-wonderland.css');

export function createApp() {
  const app = express();
  app.disable('x-powered-by');

  app.get('/favicon.ico', (_req, res) => {
    res.status(204).end();
  });

  app.get(['/', '/index.html'], async (_req, res) => {
    const [html, theme] = await Promise.all([
      fs.readFile(INDEX_HTML, 'utf8'),
      fs.readFile(THEME_CSS, 'utf8'),
    ]);
    res.type('html').send(html.replace('</head>', `<style id="gothic-wonderland-theme">\n${theme}\n</style>\n</head>`));
  });

  app.use((_req, res) => {
    res.status(404).type('text/plain').send('Not Found');
  });

  return app;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;

if (isMain) {
  const port = Number(process.env.PORT) || 3000;
  const host = '0.0.0.0';
  const app = createApp();
  app.listen(port, host, () => {
    console.log(`Server listening on http://${host}:${port}`);
  });
}
