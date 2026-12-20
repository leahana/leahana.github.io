import assert from 'node:assert/strict'
import { join } from 'node:path'
import { text } from 'node:stream/consumers'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import Hexo from 'hexo'
import { date } from 'hexo/dist/plugins/helper/date.js'
import util from 'hexo-util'

test('the graph follows Kratos index changes on the same Hexo instance', async () => {
  // Only run the generators and the in-memory router, without touching db.json or public/.
  const root = fileURLToPath(new URL('../../', import.meta.url))
  const hexo = new Hexo(root, { silent: true })
  hexo.theme.config.search = {
    provider: 'local', includes: ['post'], content: true,
    path: { index_file: 'search-index.json', page: 'search' },
  }
  hexo.extend.helper.register('url_for', util.url_for)
  hexo.extend.helper.register('strip_html', util.stripHTML)
  hexo.extend.helper.register('date', date)
  hexo.extend.filter.register('post_permalink', post => '2026/01/01/tech/backend/' + post.slug + '/')
  await hexo.loadPlugin(join(root, 'scripts/knowledge-graph.js'))
  await hexo.loadPlugin(join(root, 'themes/kratos-rebirth/scripts/search.js'))

  const Post = hexo.model('Post')
  async function insert(slug, title, date) {
    const post = await Post.insert({ slug, title, date, source: '_posts/' + slug + '.md' })
    await post.setTags(['Java'])
    return post
  }
  async function generate() {
    await hexo._generate({ cache: true })
    const html = await text(hexo.route.get('knowledge-graph/index.html'))
    assert.ok(html.includes('class="blog" href="/"'))
    const data = html.match(/<script type="application\/json" id="data">(.*?)<\/script>/s)
    assert.ok(data, 'expected the graph data script')
    assert.doesNotMatch(data[1], /</)
    return JSON.parse(data[1])
  }

  await insert('first', '示例 </script>', '2025-01-01')
  const initial = await generate()
  assert.equal(initial.posts.length, 1)
  assert.equal(initial.posts[0].title, '示例 </script>')
  assert.equal(initial.posts[0].url, '/2026/01/01/tech/backend/first/')
  assert.deepEqual(initial.links, [])

  const added = await insert('next', '另一篇文章', '2025-01-02')
  const updated = await generate()
  assert.equal(updated.posts.length, 2)
  assert.equal(updated.posts[0].url, '/2026/01/01/tech/backend/next/')
  assert.deepEqual(updated.links, [{ source: 0, target: 1, shared: ['Java'] }])

  await Post.removeById(added._id)
  assert.deepEqual(await generate(), initial)
})
