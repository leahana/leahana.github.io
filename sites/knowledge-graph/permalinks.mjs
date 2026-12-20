const origin = 'https://oiiai.top'

export function parsePermalink(value) {
  if (typeof value !== 'string') return null
  // Accept only the blog's own dated article paths. Never follow an arbitrary URL
  // or let browser path normalization change the slug used for matching.
  const path = value.startsWith(origin + '/') ? value.slice(origin.length) : value
  if (/[?#\\\s\p{Cc}]|%(?:2f|5c|2e)|\/\.{1,2}\//iu.test(path) || path.includes('//')) return null
  const match = path.match(/^\/(\d{4})\/(\d{2})\/(\d{2})\/(.+(?:\/|\.html))$/)
  if (!match) return null
  const url = new URL(path, origin)
  return { url: url.href, date: match.slice(1, 4).join('-'), slug: url.pathname.slice(12) }
}

function uniquePaths(rows) {
  const paths = new Map()
  for (const row of rows) {
    const entry = parsePermalink(row?.url)
    if (entry) paths.set(entry.slug, paths.has(entry.slug) ? null : entry.url)
  }
  return paths
}

export function resolvePermalinks(posts, publishedRows) {
  // Time zones can shift the date prefix between local Hexo and GitHub Pages.
  // Match the entire remaining path only when unique in both indices.
  const local = uniquePaths(posts)
  const published = uniquePaths(publishedRows ?? [])
  return posts.map(post => {
    const slug = parsePermalink(post.url)?.slug
    const url = local.get(slug) ? published.get(slug) ?? null : null
    return { ...post, url }
  })
}
