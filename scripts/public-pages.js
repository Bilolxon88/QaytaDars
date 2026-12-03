import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { catalog } from '../data/catalog.js';

const escape = value => String(value).replace(/[&<>"']/g, character =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
const paths = ['/', ...catalog.map(lesson => '/dars/' + lesson.id + '/')];
const links = '<ul>' + catalog.map(lesson =>
  '<li><a href="/dars/' + lesson.id + '/">' + escape(lesson.title) + '</a></li>').join('') + '</ul>';

function publicOrigin() {
  if (!process.env.QAYTADARS_PUBLIC_URL) return null;
  const url = new URL(process.env.QAYTADARS_PUBLIC_URL);
  if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash)
    throw new Error('QAYTADARS_PUBLIC_URL must be an HTTPS origin');
  return url.origin;
}

function render(template, lesson, origin) {
  const path = lesson ? '/dars/' + lesson.id + '/' : '/';
  const title = lesson ? lesson.title + ' | QaytaDars' : 'QaytaDars — o‘zbekcha darslar va adaptiv testlar';
  const description = lesson?.summary || 'QaytaDars — o‘zbekcha maktab darslari, interaktiv misollar, adaptiv testlar va xatoga mos qayta mashq.';
  const content = lesson
    ? '<main><h1>' + escape(lesson.title) + '</h1><p>' + escape(lesson.subject) + ', ' + lesson.grade + '-sinf</p><p>' + escape(lesson.simple) +
      '</p><h2>Testga tayyorgarlik</h2><ul>' + lesson.questions.map(question => '<li>' + escape(question.study) + '</li>').join('') + '</ul>' + links + '</main>'
    : '<main><h1>Savolingdan dars boshlanadi.</h1><p>' + escape(description) +
      '</p><a href="/#/yangi-dars">Savol berish</a><h2>Tayyor darslar</h2>' + links + '</main>';
  return template.replace(/<title>.*?<\/title>/, '<title>' + escape(title) + '</title>')
    .replace(/(<meta name="description" content=")[^"]*/, (_match, start) => start + escape(description))
    .replace(/(<meta property="og:title" content=")[^"]*/, (_match, start) => start + escape(title))
    .replace(/(<meta property="og:description" content=")[^"]*/, (_match, start) => start + escape(description))
    .replace(/<div id="root">[\s\S]*?<\/div>/, '<div id="root">' + content + '</div>')
    .replace('</head>', (origin ? '<link rel="canonical" href="' + escape(origin + path) + '"/>' : '') + '</head>');
}

export function publicPages() {
  const origin = publicOrigin();
  const outputPages = new Map(paths.map(path => [path.replace(/\/$/, ''), catalog.find(lesson => path === '/dars/' + lesson.id + '/')]));
  return {
    name: 'qaytadars-public-pages',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (outputPages.get(req.url.split('?')[0].replace(/\/$/, ''))) req.url = '/index.html';
        next();
      });
    },
    transformIndexHtml(html, context) {
      if (context.server) return render(html, null, origin);
      return html;
    },
    async writeBundle(options) {
      const root = resolve(options.dir);
      const index = resolve(root, 'index.html');
      const template = await readFile(index, 'utf8');
      await writeFile(index, render(template, null, origin));
      await Promise.all(catalog.map(async lesson => {
        const file = resolve(root, 'dars', lesson.id, 'index.html');
        await mkdir(dirname(file), { recursive: true });
        await writeFile(file, render(template, lesson, origin));
      }));
      const sitemap = origin ? 'Sitemap: ' + origin + '/sitemap.xml\n' : '';
      await writeFile(resolve(root, 'robots.txt'), 'User-agent: *\nDisallow: /api/\n' + sitemap);
      if (origin) await writeFile(resolve(root, 'sitemap.xml'),
        '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
          paths.map(path => '<url><loc>' + escape(origin + path) + '</loc></url>').join('') + '</urlset>');
    },
  };
}
