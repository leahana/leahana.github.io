'use strict'

const { readFile } = require('node:fs/promises')
const { join } = require('node:path')
const read = name => readFile(join(__dirname, name), 'utf8')

// The blog page and portable preview share one UI. Keep the data script
// inert even when a post title or code excerpt contains literal HTML.
async function renderGraph(graph, home, assets) {
  const [template, style, ...scripts] = await Promise.all(
    ['template.html', 'styles.css', 'themes.js', 'layout.js', 'force.js', 'orbit.js',
      'tree.js', 'map.js', 'theme-picker.js', 'views.js', 'app.js'].map(read)
  )
  const parts = {
    style: `:root{--landscape:url("${assets.landscape}");--portrait:url("${assets.portrait}")}\n`+style,
    home: home.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;'),
    data: JSON.stringify(graph).replaceAll('<', '\\u003c'),
    code: scripts.join('\n'),
  }
  return template.replace(/<!-- (style|data|code|home) -->/g, (_, id) => parts[id])
}

async function renderBlogGraph(rows, root = '/') {
  // Hexo loads scripts/ in a VM. Import ESM from this regular Node module.
  const { buildGraph } = await import('./data.mjs')
  const graph = buildGraph(rows)
  // Use the current index's paths on both the local dev server and GitHub Pages.
  for (const post of graph.posts) post.url = new URL(post.url).pathname
  return renderGraph(graph, root, {
    landscape: root + 'images/theme/background.jpg',
    portrait: root + 'images/theme/Mamimi.JPG',
  })
}

module.exports = { renderGraph, renderBlogGraph }
