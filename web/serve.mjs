import http from 'node:http';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const types = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.xml':'application/xml; charset=utf-8','.txt':'text/plain; charset=utf-8','.png':'image/png','.webmanifest':'application/manifest+json','.mp4':'video/mp4','.jpg':'image/jpeg'};
const root = path.resolve('dist');
export function serve(handler) {
  return http.createServer(async (req,res) => {
    const { pathname } = new URL(req.url,'http://localhost');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Cache-Control','no-store');
    try {
      if (pathname === '/en' || pathname === '/en/') {
        res.writeHead(308, { Location: '/' });
        return res.end();
      }
      if (pathname.startsWith('/api/')) {
        const invoke = handler || (await import('../api/[action].js')).default;
        return await invoke(req,res);
      }
      // De uitnodigingslinks /j/CODE en /c/CODE openen de accountpagina, zoals de rewrites in vercel.json.
      const target = /^\/[jc]\//.test(pathname) ? '/account/' : pathname;
      const file = path.join(root, target, target.endsWith('/') ? 'index.html' : '');
      if (!file.startsWith(root+path.sep)) throw new Error();
      const data = await readFile(file);
      res.setHeader('Content-Type',types[path.extname(file)] || 'text/plain');
      res.end(data);
    } catch (error) {
      if (error.code === 'EISDIR') {
        res.writeHead(308,{Location:pathname.replace(/^\/+/, '/')+'/'});
      } else res.writeHead(404);
      res.end();
    }
  });
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT || 3000);
  serve().listen(port, process.env.HOST || '127.0.0.1',()=>console.log('Allytact op poort '+port));
}
