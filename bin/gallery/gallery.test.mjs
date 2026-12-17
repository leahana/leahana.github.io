import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { once } from 'node:events';
import { test } from 'node:test';
import { gallery } from './server.mjs';

const file = 'tech/ai/2026-01-01-demo';
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');

test('本地图库', async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hexo-gallery-'));
  const blog = path.join(root, 'blog');
  const repo = path.join(root, 'blog-images');
  const git = (dir, ...args) => execFileSync('git', args, { cwd: dir });
  const server = gallery(blog, repo);
  t.after(() => {
    server.close();
    fs.rmSync(root, { recursive: true, force: true });
  });
  fs.mkdirSync(path.join(blog, 'source/_posts/tech/ai'), { recursive: true });
  fs.mkdirSync(path.join(blog, 'source/images/theme'), { recursive: true });
  git(blog, 'init', '-q');
  fs.writeFileSync(path.join(blog, 'source/_posts', file + '.md'),
    '---\ntitle: 文章标题\n---\n![插图](https://cdn.jsdmirror.com/gh/leahana/blog-images@dev/' + file + '/overview.png)');
  fs.writeFileSync(path.join(blog, '_config.kratos-rebirth.yml'), '  - "/images/theme/a.png"');
  fs.writeFileSync(path.join(blog, 'source/images/theme/a.png'), Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64'));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  const list = () => fetch(base + '/catalog').then(r => r.json());
  const upload = (name, folder = file, data = png, origin = base) =>
    fetch(base + '/import?' + new URLSearchParams({ name, folder }), {
      method: 'POST', headers: { origin, 'content-type': 'application/octet-stream' }, body: data
    });

  await t.test('未克隆图床时仍可查看主题素材', async () => {
    const initial = await list();
    assert.equal(initial.connected, false);
    assert.equal(initial.items[0].url, '/images/theme/a.png');
    assert.equal(initial.items[0].used.length, 1);
    assert.equal(initial.missing.length, 0);
  });
  fs.mkdirSync(repo);
  git(repo, 'init', '-q', '-b', 'dev');
  await t.test('镜像链接缺图可见，按文章导入后恢复并生成标准地址', async () => {
    assert.equal((await list()).missing.length, 1);
    const result = await upload('overview.png');
    assert.equal(result.status, 201);
    const { items, missing } = await list();
    const { key } = await result.json();
    const item = items.find(i => i.key === key);
    assert.equal(missing.length, 0);
    assert.equal(item.url, 'https://cdn.jsdelivr.net/gh/leahana/blog-images@dev/' + file + '/overview.png');
    assert.equal(item.used[0].line, 4);
    assert.equal(item.used[0].alt, '插图');
    assert.equal(item.title, '文章标题');
    const response = await fetch(base + '/image?' + new URLSearchParams({ key }));
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), png);
  });
  await t.test('禁止覆盖、越界、新建虚构文章和伪造图片', async () => {
    assert.equal((await upload('overview.png')).status, 409);
    assert.equal((await upload('../escape.png')).status, 400);
    assert.equal((await upload('extra.png', '../outside')).status, 400);
    assert.equal((await upload('extra.png', 'fake')).status, 400);
    assert.equal((await upload('bad.jpg')).status, 400);
    assert.equal((await fetch(base + '/image?key=../.git/config')).status, 404);
  });
  await t.test('同内容换文件名被拦截，确认另存后可以在图库查重', async () => {
    assert.equal((await upload('second.png')).status, 400);
    const params = new URLSearchParams({ name: 'second.png', folder: file, duplicate: 'allow' });
    const copy = await fetch(base + '/import?' + params, {
      method: 'POST', headers: { origin: base, 'content-type': 'application/octet-stream' }, body: png
    });
    assert.equal(copy.status, 201);
    const same = (await list()).items.filter(i => i.duplicates);
    assert.equal(same.length, 2);
    assert.equal(same[0].hash, same[1].hash);
    assert.ok(same.every(i => i.pending && i.duplicates === 1));
    fs.unlinkSync(path.join(repo, file, 'second.png'));
  });
  await t.test('禁止跨站导入和非 dev 分支写入', async () => {
    assert.equal((await upload('x.png', file, png, 'https://example.org')).status, 403);
    git(repo, 'symbolic-ref', 'HEAD', 'refs/heads/main');
    assert.equal((await upload('x.png')).status, 400);
    assert.deepEqual(fs.readdirSync(path.join(repo, file)), ['overview.png']);
  });
});

test('发布只推送预览的图片，测试远端为临时裸仓库', async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gallery-git-'));
  const repo = path.join(root, 'blog-images');
  const remote = path.join(root, 'test.git').replaceAll('\\', '/');
  const git = (cwd, ...args) => execFileSync('git', args, {
    cwd, encoding: 'utf8', stdio: ['ignore','pipe','pipe']
  }).trim();
  fs.mkdirSync(repo);
  const server = gallery(root, repo, remote);
  t.after(() => {
    server.close();
    fs.rmSync(root, { recursive:true, force:true });
  });
  git(root, 'init', '-q');
  fs.mkdirSync(path.join(root, 'source/images/theme'), { recursive:true });
  fs.writeFileSync(path.join(root, '_config.kratos-rebirth.yml'), '');
  git(root, 'init', '--bare', '-q', '-b', 'dev', remote);
  git(repo, 'init', '-q', '-b', 'dev');
  git(repo, 'config', 'user.name', 'Gallery Test');
  git(repo, 'config', 'user.email', 'test@example.org');
  git(repo, 'config', 'commit.gpgsign', 'false');
  git(repo, 'commit', '--allow-empty', '-m', 'base');
  git(repo, 'remote', 'add', 'origin', remote);
  git(repo, 'push', '-u', 'origin', 'dev');
  fs.mkdirSync(path.join(repo, file), { recursive:true });
  fs.writeFileSync(path.join(repo, 'notes.txt'), 'not for publishing');
  git(repo, 'add', 'notes.txt');
  const photo = file + '/calendar.png';
  fs.writeFileSync(path.join(repo, photo), png);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  async function select() {
    const { items } = await (await fetch(base + '/catalog')).json();
    return items.find(i => i.name === photo);
  }
  const post = ({ key, hash }, origin = base) => fetch(base + '/publish?' + new URLSearchParams({ key, hash }), {
    method: 'POST', headers: { origin, 'x-gallery-action': 'publish' }
  });
  const item = await select();
  assert.ok(item.pending);
  assert.equal((await post(item, 'https://example.org')).status, 403);
  assert.equal((await post({ ...item, hash: 'bad' })).status, 409);
  git(repo, 'remote', 'set-url', '--push', 'origin', path.join(root, 'wrong.git'));
  assert.equal((await post(item)).status, 400);
  git(repo, 'remote', 'set-url', '--push', 'origin', remote);
  fs.appendFileSync(path.join(repo, photo), 'changed');
  assert.equal((await post(item)).status, 400);
  fs.writeFileSync(path.join(repo, photo), png);
  git(remote, 'config', 'receive.denyNonFastForwards', 'true');
  git(remote, 'config', 'receive.hideRefs', 'refs/heads/dev');
  const rejected = await post(item);
  assert.match((await rejected.json()).error, /推送失败/);
  const commit = git(repo, 'rev-parse', 'HEAD');
  assert.notEqual(git(remote, 'rev-parse', 'dev'), commit);
  git(remote, 'config', '--unset', 'receive.hideRefs');
  const ok = await post(await select());
  const data = await ok.json();
  assert.equal(ok.status, 200, data.error);
  assert.equal(data.commit, commit);
  assert.equal(git(remote, 'rev-parse', 'dev'), commit);
  assert.equal(git(remote, 'ls-tree', '-r', '--name-only', 'dev'), photo);
  assert.equal(git(repo, 'diff', '--cached', '--name-only'), 'notes.txt');
  assert.equal((await select()).pending, false);
  fs.appendFileSync(path.join(repo, photo), 'updated');
  const updated = await post(await select());
  assert.equal(updated.status, 200);
  const latest = git(remote, 'rev-parse', 'dev');
  assert.notEqual(latest, commit);
  assert.equal(git(remote, 'ls-tree', '-r', '--name-only', 'dev'), photo);
  git(repo, 'commit', '-m', 'unrelated local commit');
  fs.appendFileSync(path.join(repo, photo), 'change');
  assert.equal((await post(await select())).status, 400);
  assert.equal(git(remote, 'rev-parse', 'dev'), latest);
});
