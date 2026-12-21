import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = file => readFileSync(file, 'utf8');
const published = JSON.parse(read('config/published-post-paths.json'));
const index = JSON.parse(read('public/search-index.json'));
const posts = new Map(index.map(post => [post.url, post]));

// 以发布前的 URL 验证实际输出。旧文章的文件名日期与发布日期不一定相同。
for (const path of published) {
  const slug = path.replace(/^\d{4}\/\d{2}\/\d{2}\//, '').slice(0, -1);
  const source = read(`source/_posts/${slug}.md`);
  const date = source.match(/^date:\s*(\d{4}-\d\d-\d\d) (\d\d:\d\d:\d\d)/m);
  assert.ok(date, `找不到原始发布日期：${slug}`);
  const [, day, time] = date;
  const iso = new Date(`${day}T${time}+08:00`).toISOString();
  const post = posts.get('/' + path);
  assert.equal(post?.date, iso, `搜索索引中的路径或时间有误：${path}`);
  assert.equal(post.displayDate, day, `搜索和 404 推荐日期有误：${path}`);

  const html = read(`public/${path}index.html`);
  assert.ok(html.includes(`"datePublished":"${iso}"`), `页面发布时间有误：${path}`);
  // 部分旧文使用 page 布局，页面上仅展示最后编辑日期。
  if (!/^layout:\s*page\s*$/m.test(source)) {
    const visible = html.match(/<time [^>]*itemprop="datePublished"[^>]*>(.*?)<\/time>/s);
    assert.ok(visible?.[1].includes(day), `页面显示日期有误：${path}`);
  }
}

console.log(`已验证 ${published.length} 篇文章的原始链接和北京时间`);
