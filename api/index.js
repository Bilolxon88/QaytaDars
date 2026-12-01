import app from '../server/app.js';

export default function handler(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const route = url.searchParams.get('qdRoute');
  if (route) {
    url.searchParams.delete('qdRoute');
    const query = url.searchParams.toString();
    req.url = '/api/' + route + (query ? '?' + query : '');
  }
  return app(req, res);
}
