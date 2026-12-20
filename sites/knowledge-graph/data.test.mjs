import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { buildGraph } from './data.mjs'
import { resolvePermalinks } from './permalinks.mjs'

const sample = {
  title: '代码示例',
  date: '2026-04-12T16:00:00Z',
  url: '/2026/04/13/tech/tools/tracking/example/',
  categories: [['tech'], ['tools'], ['tracking']],
  tags: [['Claude Code'], ['claude-code'], ['CLI']],
  content: '🎯 一句话定位：用 &lt;code&gt; 集成 CI&#x2F;CD。 💡 核心理念：示例',
}

test('keeps only article URLs and uses the permalink date instead of UTC', () => {
  const { posts, links } = buildGraph([
    { ...sample, url: '/about/index.html' },
    { ...sample, url: '/2026/04/13/asset.css' },
    { ...sample, url: '//example.net/2026/04/13/other/' },
    { ...sample, title: '' },
    sample,
    { title: '设计模式', url: '/2023/01/01/design_patterns/home/', categories: [['undefined']] },
  ])
  assert.deepEqual(posts, [
    {
      id: 0, title: '代码示例', date: '2026-04-13', group: 'tools',
      url: 'https://oiiai.top' + sample.url, tags: ['Claude Code', 'CLI'],
      excerpt: '用 <code> 集成 CI/CD。',
    },
    {
      id: 1, title: '设计模式', date: '2023-01-01', group: 'patterns',
      url: 'https://oiiai.top/2023/01/01/design_patterns/home/', tags: [], excerpt: '',
    },
  ])
  assert.deepEqual(links, [])
})

test('coalesces tag aliases and creates one edge per pair, preserving distinct technical terms', () => {
  const rows = [
    ['java', 'mysql', 'Claude Code', 'claude-code', 'C#', 'Gemini CLI'],
    ['Java', 'MySQL', 'CLAUDE-CODE', 'C++', 'gemini-cli'],
    ['mysql', 'Claude', 'C'],
  ].map((tags, i) => ({ ...sample, url: '/2026/01/01/' + i + '/', tags }))
  const { posts, links } = buildGraph(rows)
  assert.deepEqual(posts[0].tags, ['Java', 'MySQL', 'Claude Code', 'C#', 'Gemini CLI'])
  assert.deepEqual(links, [
    { source: 0, target: 1, shared: ['Java', 'MySQL', 'Claude Code', 'Gemini CLI'] },
    { source: 0, target: 2, shared: ['MySQL'] },
    { source: 1, target: 2, shared: ['MySQL'] },
  ])
})

test('handles a new category and truncates excerpts without splitting emoji', () => {
  const [{ group, excerpt }] = buildGraph([{
    title: '新文章', url: '/2026/12/20/new/entry/', content: '🌙'.repeat(200),
  }]).posts
  assert.equal(group, 'other')
  assert.equal(excerpt, '🌙'.repeat(109) + '…')
})

test('uses the published prefix without changing the local article or its displayed date', () => {
  const { posts } = buildGraph([sample])
  const path = sample.url.replace('04/13', '04/12')
  const [result] = resolvePermalinks(posts, [{ url: path }, { url: '/2026/04/12/tech/ai/example/' }])
  assert.deepEqual(result, { ...posts[0], url: 'https://oiiai.top' + path })
  assert.equal(result.date, '2026-04-13')
  assert.equal(posts[0].url, 'https://oiiai.top' + sample.url)
})

test('unknown, ambiguous and unsafe published paths cannot turn into links', () => {
  const { posts } = buildGraph([sample])
  const other = { url: sample.url.replace('04/13', '04/12') }
  for (const rows of [
    undefined, null, [], [sample, other],
    [{ url: '/2026/04/13/tech/ai/example/' }],
    [{ url: 'https://oiiai.top.example.org' + sample.url }],
    [{ url: 'https://oiiai.top@other.org' + sample.url }],
    [{ url: '/2026/04/13/evil/../tech/tools/tracking/example/' }],
    [{ url: sample.url + '?target=other.org' }],
    [{ url: 'javascript:alert(0)' }],
  ]) {
    assert.equal(resolvePermalinks(posts, rows)[0].url, null)
  }
  assert.deepEqual(resolvePermalinks([...posts, other], [sample]).map(p => p.url), [null, null])
})

const index = new URL('../../public/search-index.json', import.meta.url)
test('every article pair in the local Hexo index has exactly its shared tags', { skip: !existsSync(index) }, () => {
  const rows = JSON.parse(readFileSync(index, 'utf8'))
  const { posts, links } = buildGraph(rows)
  assert.equal(posts.length, rows.filter(row => /^\/\d{4}\/\d\d\/\d\d\/.+\/$/.test(row.url) && row.title).length)
  const pairs = new Map(links.map(({ source, target, shared }) => [source + '-' + target, shared]))
  assert.equal(pairs.size, links.length)
  for (const post of posts) {
    for (const prior of posts.slice(0, post.id)) {
      const expected = post.tags.filter(tag => prior.tags.includes(tag))
      const key = prior.id + '-' + post.id
      assert.deepEqual(pairs.get(key) ?? [], expected)
      pairs.delete(key)
    }
  }
  assert.equal(pairs.size, 0)
})
