import { parsePermalink } from './permalinks.mjs'

const groups = new Map([
  ['ai', 'ai'], ['backend', 'backend'], ['tools', 'tools'], ['tracking', 'tools'],
  ['设计模式', 'patterns'], ['design_patterns', 'patterns'],
  ['gaming', 'gaming'], ['mindset', 'mindset'],
])

// Keep meaningful punctuation (C++, C#, etc.) and normalize spelling variants only.
const tagKey = name => name.toLowerCase().replace(/[-\s]+/g, ' ')
const preferred = [
  'Claude Code', 'OpenCode', 'Codex', 'Gemini CLI', 'AI Coding', 'Multi-Agent',
  'Google', 'OpenAI', 'GitHub Actions', 'Skill', 'MCP', 'Terminal', 'Python',
  'Java', 'MySQL', 'MyBatis', 'MyBatis Plus', 'SQL', 'Spring Boot', 'Redis',
  'Oracle', 'CI/CD', 'Prompt Engineering', 'Context Engineering',
]

function names(items = []) {
  return items.map(item => Array.isArray(item) ? item[0] : item)
    .filter(name => typeof name === 'string' && name.trim())
    .map(name => name.trim())
}

const entities = new Map([
  ['amp', '&'], ['quot', '"'], ['apos', "'"], ['lt', '<'], ['gt', '>'], ['nbsp', ' '],
])

function excerpt(content = '', title) {
  // Kratos strips HTML tags but leaves escaped characters and heading text.
  let text = content.slice(0, 1500)
    .replace(/&(#(?:x[\da-f]+|\d+)|\w+);/gi, (match, code) => {
      if (!code.startsWith('#')) return entities.get(code) ?? match
      const cp = Number(code.slice(1).replace(/^x/i, '0x'))
      return cp <= 0x10ffff ? String.fromCodePoint(cp) : match
    })
    .replace(/\s+/g, ' ').trim()
    .replace(/^.{0,90}?(?:一句话定位|核心摘要|核心观点)[：:]\s*/u, '')
    .replace(/^对话存档：/, '')
  if (text.startsWith(title)) text = text.slice(title.length).trimStart()
  text = text.replace(/^(?:一、基础介绍|前言|背景|笔记(?=设计模式))/, '')
    .replace(/^(?:\[返回技术博客\] )?目录 .{0,120}?一、(?:应用场景1\.1 )?/, '')
    .split(/(?:💡|核心理念[：:]| 更新记录 | \d{4} 年Q\d)/u)[0].trim()
  const characters = Array.from(text)
  if (characters.length <= 110) return text
  const start = characters.slice(0, 109).join('')
  const end = start.lastIndexOf('。')
  return end >= 48 ? start.slice(0, end + 1) : start.trimEnd() + '…'
}

export function buildGraph(rows) {
  const labels = new Map(preferred.map(label => [tagKey(label), label]))
  labels.set('ci cd', 'CI/CD')
  const posts = []
  const links = []
  const byTag = new Map()
  for (const row of rows) {
    const permalink = parsePermalink(row?.url)
    if (!permalink || !row.title?.trim()) continue
    const { url, date, slug } = permalink

    const categories = names(row.categories).reverse().concat(slug.split('/'))
    const group = groups.get(categories.find(name => groups.has(name))) ?? 'other'
    const tags = new Set()
    for (const name of names(row.tags)) {
      const key = tagKey(name)
      if (!labels.has(key)) labels.set(key, name)
      tags.add(labels.get(key))
    }
    const id = posts.length
    const title = row.title.trim()
    posts.push({
      id, title, url, date, group,
      tags: [...tags], excerpt: excerpt(row.content, title),
    })

    // Visit each earlier article sharing a tag, coalescing multiple tags into one edge.
    const pairs = new Map()
    for (const tag of tags) {
      if (!byTag.has(tag)) byTag.set(tag, [])
      const earlier = byTag.get(tag)
      for (const source of earlier) {
        if (!pairs.has(source)) pairs.set(source, [])
        pairs.get(source).push(tag)
      }
      earlier.push(id)
    }
    for (const [source, shared] of pairs) links.push({ source, target: id, shared })
  }
  return { posts, links }
}
