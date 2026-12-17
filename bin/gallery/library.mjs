import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const cdn = 'https://cdn.jsdelivr.net/gh/leahana/blog-images@dev/';
const theme = 'source/images/theme/';
const posts = 'source/_posts/';
export const git = (cwd, ...args) =>
  execFileSync('git', args, { cwd, encoding: 'utf8', windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'] }).trimEnd();
export const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const files = (root, folder) =>
  git(root, 'ls-files', '-co', '--exclude-standard', '-z', '--', folder)
    .split('\0').filter(Boolean);
const image = /\.(?:webp|png|jpe?g|gif|svg|avif)$/i;
const encodePath = file => file.split('/').map(encodeURIComponent).join('/');

export function checkedFile(root, file) {
  const full = path.join(root, file);
  const relative = path.relative(fs.realpathSync(root), fs.realpathSync(full));
  if (relative !== path.normalize(file) || !fs.statSync(full).isFile()) {
    throw new Error('不允许读取链接或目录外的文件');
  }
  return full;
}

// 仅检查本机 Git 状态。远程分支可能已更新，实际发布前再核对。
function pendingImages(repo) {
  const names = new Set(git(repo, 'ls-files', '-oz', '--exclude-standard').split('\0'));
  const refs = git(repo, 'for-each-ref', '--format=%(refname)', 'refs/heads/dev', 'refs/remotes/origin/dev');
  const base = refs.includes('refs/remotes/origin/dev') ? 'refs/remotes/origin/dev' : 'HEAD';
  if (refs) {
    for (const file of git(repo, 'diff', '--name-only', '--no-renames', '-z', base, '--').split('\0')) names.add(file);
  } else {
    for (const file of git(repo, 'ls-files', '-z').split('\0')) names.add(file);
  }
  return names;
}

export function catalog(blog, repo) {
  const connected = fs.existsSync(path.join(repo, '.git'));
  const branch = connected ? git(repo, 'branch', '--show-current') : '';
  const pending = branch === 'dev' ? pendingImages(repo) : new Set();
  const refs = new Map();
  const articles = [];
  const titles = new Map();
  const covers = [];
  function scan(file) {
    const text = fs.readFileSync(checkedFile(blog, file), 'utf8');
    const title = text.match(/^title:\s*(.+)$/m)?.[1]?.replace(/^['"]|['"]$/g, '') || file;
    if (file.startsWith(posts)) {
      const folder = file.slice(posts.length, -3);
      titles.set(folder, title);
      articles.push({ title, folder });
    }
    for (const [i, line] of text.split(/\r?\n/).entries()) {
      const pattern = /https:\/\/cdn\.(?:jsdelivr\.net|jsdmirror\.com)\/gh\/leahana\/blog-images@dev\/([^\s)"'<>?#]+)|\/images\/theme\/[^\s)"'<>?#]+/g;
      for (const [url, remote] of line.matchAll(pattern)) {
        let key;
        try { key = remote ? 'cdn/' + decodeURIComponent(remote) : 'theme/' + url.slice(14); }
        catch { continue; }
        if (!image.test(key)) continue;
        if (!refs.has(key)) refs.set(key, []);
        const alt = line.match(/!\[([^\]]*)\]/)?.[1] || '';
        refs.get(key).push({ file, line: i + 1, title, alt, url });
        if (file === '_config.kratos-rebirth.yml' && /^\s*- /.test(line)) covers.push(key);
      }
    }
  }
  for (const file of files(blog, 'source').filter(f => f.endsWith('.md'))) scan(file);
  scan('_config.kratos-rebirth.yml');
  const items = [];
  function include(root, file, source, name) {
    if (!image.test(name) || !fs.existsSync(path.join(root, file))) return;
    const full = checkedFile(root, file);
    const key = source + '/' + name;
    const used = refs.get(key) || [];
    refs.delete(key);
    const url = source === 'cdn' ? cdn + encodePath(name) : '/images/theme/' + encodePath(name);
    const title = titles.get(path.posix.dirname(name)) || '';
    const { size, mtimeMs } = fs.statSync(full);
    const hash = digest(fs.readFileSync(full));
    items.push({ key, source, name, size, mtimeMs, url, used, title, hash,
      pending: source === 'cdn' && pending.has(name) });
  }
  for (const file of files(blog, theme)) include(blog, file, 'theme', file.slice(theme.length));
  if (connected) {
    for (const file of files(repo, '.')) include(repo, file, 'cdn', file);
  }
  const counts = new Map();
  for (const item of items) counts.set(item.hash, (counts.get(item.hash) || 0) + 1);
  for (const item of items) item.duplicates = counts.get(item.hash) - 1;
  items.sort((a, b) => {
    const rank = item => covers.includes(item.key) ? covers.indexOf(item.key) : Infinity;
    return rank(a) - rank(b) || b.mtimeMs - a.mtimeMs || a.name.localeCompare(b.name);
  });
  articles.sort((a, b) => path.posix.basename(b.folder).localeCompare(path.posix.basename(a.folder)));
  const missing = [...refs].filter(([key]) => connected || !key.startsWith('cdn/'));
  return { items, articles, connected, branch, missing };
}

export function fileFor(item, blog, repo) {
  return item.source === 'cdn'
    ? checkedFile(repo, item.name) : checkedFile(blog, theme + item.name);
}

export function validImage(name, bytes) {
  const ext = path.extname(name).toLowerCase();
  if (ext === '.png') return bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a';
  if (ext === '.webp') return bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
  return ['.jpg', '.jpeg'].includes(ext) && bytes.subarray(0, 3).toString('hex') === 'ffd8ff';
}

export function addImage(blog, repo, folder, name, bytes, allowDuplicate = false) {
  if (!fs.existsSync(path.join(repo, '.git')) || git(repo, 'branch', '--show-current') !== 'dev') {
    throw new Error('请先将 blog-images 切换到 dev 分支');
  }
  if (!/^[\w-]+(?:\/[\w-]+)*$/.test(folder) ||
      !files(blog, posts).includes(posts + folder + '.md')) throw new Error('请选择现有文章');
  if (!/^[a-z0-9][a-z0-9_-]{0,95}\.(png|jpg|jpeg|webp)$/i.test(name) ||
      /^(con|aux|nul|prn|com\d|lpt\d)\./i.test(name)) throw new Error('文件名仅支持英文、数字、短横线和下划线');
  if (!validImage(name, bytes)) throw new Error('图片内容和扩展名不匹配');
  if (fs.existsSync(path.join(repo, folder, name))) {
    throw Object.assign(new Error('同名文件已存在'), { code: 'EEXIST' });
  }
  if (!allowDuplicate) {
    const hash = digest(bytes);
    const same = catalog(blog, repo).items.find(item => item.hash === hash);
    if (same) throw new Error('已有相同图片，请复用链接或确认另存一份：' + same.name);
  }
  let dir = fs.realpathSync(repo);
  for (const segment of folder.split('/')) {
    dir = path.join(dir, segment);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir);
    if (fs.lstatSync(dir).isSymbolicLink() || fs.realpathSync(dir) !== dir) {
      throw new Error('禁止通过链接写入图片');
    }
  }
  fs.writeFileSync(path.join(dir, name), bytes, { flag: 'wx' });
  return 'cdn/' + folder + '/' + name;
}
