'use strict';

/**
 * Hexo Mermaid 渲染升级过滤器
 * 1. after_post_render: 将 <pre><code class="highlight mermaid"> 自动转换为
 *    - 有紧邻插图（<details> 插图版 或 blog-images 直出图） -> .kr-diagram-tabs（默认展示插图，Tab 懒渲染流程图）
 *    - 独立流程图 -> .kr-diagram-card（视口懒渲染）
 * 2. after_render:html: 兜底剥离任何残留的旧版 mermaid.min.js（防止主题子模块未同步导致 404/版本冲突），
 *    并确保 /others/mermaid.js 始终带 defer。
 */

const ENTITY_MAP = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

function decodeHtmlEntities(str) {
  if (!str) return '';
  return str.replace(/&([a-zA-Z]+|#\d+|#x[0-9a-fA-F]+);/g, (match, code) => {
    if (code[0] === '#') {
      const isHex = code[1] === 'x' || code[1] === 'X';
      const num = parseInt(isHex ? code.slice(2) : code.slice(1), isHex ? 16 : 10);
      return Number.isFinite(num) ? String.fromCodePoint(num) : match;
    }
    return Object.prototype.hasOwnProperty.call(ENTITY_MAP, code) ? ENTITY_MAP[code] : match;
  });
}

function escapeAttr(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\r\n|\r|\n/g, '&#10;');
}

function extractImgInfo(html) {
  if (!html) return null;
  const imgMatch = html.match(/<img\b([^>]*)>/i);
  if (!imgMatch) return null;
  const attrs = imgMatch[1];
  const srcMatch = attrs.match(/\bsrc=["']([^"']+)["']/i);
  if (!srcMatch) return null;
  const altMatch = attrs.match(/\balt=["']([^"']*)["']/i);
  return {
    src: decodeHtmlEntities(srcMatch[1]),
    alt: altMatch ? decodeHtmlEntities(altMatch[1]).trim() : '',
  };
}

function buildTabsHtml(rawMermaid, imgInfo) {
  const encodedSrc = escapeAttr(rawMermaid);
  const imgSrc = escapeAttr(imgInfo.src);
  const imgAlt = escapeAttr(imgInfo.alt);

  return [
    '<div class="kr-diagram-tabs" data-diagram-tabs>',
    '  <div class="kr-diagram-tabs-header">',
    '    <div class="kr-diagram-tablist" role="tablist" aria-label="图表视图切换">',
    '      <button type="button" class="kr-diagram-tab is-active" role="tab" aria-selected="true" data-tab="image">🖼️ 插图版</button>',
    '      <button type="button" class="kr-diagram-tab" role="tab" aria-selected="false" data-tab="mermaid">📐 流程图</button>',
    '    </div>',
    '    <div class="kr-diagram-actions">',
    '      <button type="button" class="kr-diagram-zoom" hidden title="放大查看流程图">放大</button>',
    '      <button type="button" class="kr-diagram-copy" hidden title="复制 Mermaid 源码">复制源码</button>',
    '    </div>',
    '  </div>',
    '  <div class="kr-diagram-panel is-active" role="tabpanel" data-panel="image">',
    `    <figure class="kr-diagram-figure"><img src="${imgSrc}" alt="${imgAlt}" loading="lazy"></figure>`,
    '  </div>',
    '  <div class="kr-diagram-panel" role="tabpanel" data-panel="mermaid" hidden>',
    `    <div class="kr-mermaid-host" data-mermaid-src="${encodedSrc}"><div class="kr-mermaid-status">切换到流程图时自动渲染</div></div>`,
    '  </div>',
    '</div>',
  ].join('\n');
}

function buildCardHtml(rawMermaid) {
  const encodedSrc = escapeAttr(rawMermaid);
  return [
    '<div class="kr-diagram-card">',
    '  <div class="kr-diagram-tabs-header">',
    '    <div class="kr-diagram-tablist">',
    '      <span class="kr-diagram-badge">📐 流程图</span>',
    '    </div>',
    '    <div class="kr-diagram-actions">',
    '      <button type="button" class="kr-diagram-zoom" title="放大查看流程图">放大</button>',
    '      <button type="button" class="kr-diagram-copy" title="复制 Mermaid 源码">复制源码</button>',
    '    </div>',
    '  </div>',
    `  <div class="kr-mermaid-host" data-auto-render="true" data-mermaid-src="${encodedSrc}"><div class="kr-mermaid-status">流程图加载中...</div></div>`,
    '</div>',
  ].join('\n');
}

// 匹配 Hexo highlight.exclude_languages 输出的 <pre><code class="highlight mermaid">...</code></pre>
// 及可选紧邻的插图（模式 A：<details> 插图版；模式 B：直出 blog-images 单图段落）
const MERMAID_BLOCK_RE =
  /<pre>\s*<code\b[^>]*\bclass=["'][^"']*\bmermaid\b[^"']*["'][^>]*>([\s\S]*?)<\/code>\s*<\/pre>(?:\s*(?:(<details>\s*<summary>(?:(?!<\/summary>)[\s\S])*?插图版(?:(?!<\/summary>)[\s\S])*?<\/summary>([\s\S]*?)<\/details>)|(<p>\s*<img\b[^>]*blog-images[^>]*>\s*<\/p>)))?/gi;

function transformDiagrams(html) {
  if (!html || !html.includes('mermaid')) return html;
  return html.replace(
    MERMAID_BLOCK_RE,
    (fullMatch, codeBody, detailsBlock, detailsInner, directImgPara) => {
      const rawMermaid = decodeHtmlEntities(codeBody).replace(/^\n+|\n+$/g, '');
      const pairedHtml = detailsInner || directImgPara || '';
      const imgInfo = pairedHtml ? extractImgInfo(pairedHtml) : null;
      if (imgInfo) {
        return buildTabsHtml(rawMermaid, imgInfo);
      }
      return buildCardHtml(rawMermaid);
    },
  );
}

hexo.extend.filter.register('after_post_render', function (data) {
  if (!data) return data;
  if (typeof data.content === 'string') {
    data.content = transformDiagrams(data.content);
  }
  if (typeof data.excerpt === 'string' && data.excerpt) {
    data.excerpt = transformDiagrams(data.excerpt);
  }
  return data;
});

hexo.extend.filter.register('after_render:html', function (html) {
  if (typeof html !== 'string') return html;

  // 1. 剥离任何误注入的 mermaid(.min).js（不伤及 /others/mermaid.js）
  let cleaned = html.replace(
    /<script\b[^>]*\bsrc=["']([^"']*)["'][^>]*>\s*<\/script>\s*/gi,
    (tag, src) => {
      if (/\/others\/mermaid\.js(?:[?#]|$)/i.test(src)) {
        return tag;
      }
      if (/(?:^|[\/@])mermaid(?:\.min)?\.js(?:[?#]|$)/i.test(src)) {
        return '';
      }
      return tag;
    },
  );

  // 2. 确保 /others/mermaid.js 始终带 defer
  cleaned = cleaned.replace(
    /<script\b([^>]*\bsrc=["'][^"']*\/others\/mermaid\.js(?:[?#][^"']*)?["'][^>]*)>/gi,
    (tag, attrs) => {
      if (/\bdefer\b/i.test(attrs)) return tag;
      return `<script${attrs} defer>`;
    },
  );

  return cleaned;
});
