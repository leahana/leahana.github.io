import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { buildGraph } from './data.mjs'
import { resolvePermalinks } from './permalinks.mjs'
import { renderGraph } from './render.cjs'

const here = new URL('.', import.meta.url)
const read = name => readFile(new URL(name, here), 'utf8')
const graph = buildGraph(JSON.parse(await read('../../public/search-index.json')))
if (!graph.posts.length) throw new Error('No dated posts in the local Hexo search index')
let published
try {
  published = JSON.parse(execFileSync('git', ['show', 'origin/gh-pages:search-index.json'], {
    cwd: here, maxBuffer: 32 * 1024 * 1024, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']
  }))
} catch {
  console.warn('No local gh-pages index. Original article links will be unavailable.')
}
graph.posts = resolvePermalinks(graph.posts, published)
const jpeg = async name => {
  const bytes = await readFile(new URL('../../source/images/theme/'+name, here))
  return 'data:image/jpeg;base64,'+bytes.toString('base64')
}
const html = await renderGraph(graph, 'https://oiiai.top/', {
  landscape: await jpeg('background.jpg'),
  portrait: await jpeg('Mamimi.JPG'),
})
await mkdir(new URL('dist/', here), { recursive: true })
await writeFile(new URL('dist/index.html', here), html)
console.log('dist/index.html', graph.posts.length, 'posts,', graph.links.length, 'relationships,',
  graph.posts.filter(p => p.url).length, 'blog URLs')
