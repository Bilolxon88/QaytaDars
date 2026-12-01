import express from 'express';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { createGzip } from 'node:zlib';
import app from './app.js';
import { launchLocalModel } from './local-model.js';

if (existsSync('dist/index.html')) {
  const assets = resolve('dist/assets');
  const cache = 'public, max-age=31536000, immutable';
  app.use('/assets', (req, res, next) => {
    if (req.method !== 'GET' || req.headers.range || !req.acceptsEncodings('gzip')) return next();
    if (!/^\/[\w.-]+-[\w-]+\.(?:js|css)$/.test(req.path)) return next();
    const file = resolve(assets, req.path.slice(1));
    if (!statSync(file, { throwIfNoEntry: false })?.isFile()) return next();
    res.vary('Accept-Encoding');
    res.set({ 'Content-Encoding': 'gzip', 'Cache-Control': cache });
    res.type(file.endsWith('.css') ? 'css' : 'js');
    const source = createReadStream(file);
    const gzip = createGzip();
    res.on('close', () => { source.destroy(); gzip.destroy(); });
    source.on('error', () => res.destroy());
    gzip.on('error', () => res.destroy());
    source.pipe(gzip).pipe(res);
  });
  app.use('/assets', express.static(assets, { maxAge: '1y', immutable: true, setHeaders: res => res.vary('Accept-Encoding') }));
  app.use(express.static('dist', { maxAge: '1h', setHeaders: (res, path) => {
    if (path.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache');
  } }));
}
if (process.connected) process.once('disconnect', () => process.exit(0));
app.listen(Number(process.env.PORT || 8787), '0.0.0.0', () => {
  launchLocalModel();
  console.log('QaytaDars API: http://localhost:' + (process.env.PORT || 8787));
});
