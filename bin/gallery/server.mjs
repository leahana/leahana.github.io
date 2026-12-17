import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { addImage, catalog, fileFor } from './library.mjs';
import { publish } from './publish.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));
const site = path.resolve(here, '../..');
const port = Number(process.env.GALLERY_PORT || 4188);
const host = '127.0.0.1:' + port;
const appFiles = new Map([['/', 'index.html'], ['/app.js', 'app.js'], ['/style.css', 'style.css']]);
const types = {
  html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css',
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif',
  webp: 'image/webp', avif: 'image/avif', svg: 'image/svg+xml'
};

export function gallery(blog, repo, testRemote) {
  let index;
  let publishing = false;
  return http.createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' blob:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'");
    res.setHeader('Cache-Control', 'no-store');
    function json(status, obj) {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(obj));
    }
    try {
      const local = '127.0.0.1:' + req.socket.localPort;
      const origin = 'http://' + local;
      if (req.headers.host !== local || (req.headers.origin && req.headers.origin !== origin)) {
        return json(403, { error: '只允许本机访问' });
      }
      const { pathname, searchParams } = new URL(req.url, origin);
      if (req.method === 'POST' && pathname === '/publish') {
        if (req.headers.origin !== origin || req.headers['x-gallery-action'] !== 'publish') {
          return json(403, { error: '请从本机图库发布' });
        }
        if (publishing) return json(409, { error: '已有图片正在发布，请稍后再试' });
        const key = searchParams.get('key');
        const hash = searchParams.get('hash');
        if (!index?.items.some(i => i.pending && i.key === key && i.hash === hash)) {
          return json(409, { error: '请先刷新并选择待发布的图床图片' });
        }
        publishing = true;
        try {
          return json(200, await publish(blog, repo, key, hash, testRemote));
        } finally { publishing = false; }
      }
      if (req.method === 'POST' && pathname === '/import') {
        if (req.headers.origin !== origin || req.headers['content-type'] !== 'application/octet-stream') {
          return json(403, { error: '请从图库页面导入' });
        }
        const limit = 10 * 1024 * 1024;
        if (Number(req.headers['content-length']) > limit) return json(413, { error: '文件超过 10 MB' });
        const chunks = [];
        let length = 0;
        for await (const chunk of req) {
          length += chunk.length;
          if (length > limit) return json(413, { error: '文件超过 10 MB' });
          chunks.push(chunk);
        }
        const key = addImage(blog, repo, searchParams.get('folder') || '', searchParams.get('name') || '',
          Buffer.concat(chunks), searchParams.get('duplicate') === 'allow');
        return json(201, { key });
      }
      if (req.method !== 'GET') return json(405, {});
      if (pathname === '/catalog') {
        index = catalog(blog, repo);
        return json(200, index);
      }
      let file;
      if (appFiles.has(pathname)) file = path.join(here, appFiles.get(pathname));
      if (pathname === '/image') {
        const item = index?.items.find(i => i.key === searchParams.get('key'));
        if (item) file = fileFor(item, blog, repo);
      }
      if (!file) return json(404, {});
      res.setHeader('Content-Type', types[path.extname(file).slice(1).toLowerCase()]);
      res.end(fs.readFileSync(file));
    } catch (error) {
      if (error.code === 'EEXIST') return json(409, { error: '同名文件已存在，请更换文件名' });
      if (error.code || error.status) {
        console.error('Gallery operation failed', error.code || error.status);
        return json(500, { error: '操作失败，请检查图床仓库、分支同步状态与文件权限' });
      }
      json(400, { error: error.message });
    }
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const repo = path.resolve(site, '../blog-images');
  gallery(site, repo).listen(port, '127.0.0.1', () => console.log('博客图库  http://' + host));
}
