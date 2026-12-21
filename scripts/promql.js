'use strict';

const { prismHighlight } = require('hexo-util');
const highlight = hexo.extend.highlight.query('highlight.js');

// Hexo 的 Highlight.js 将 PromQL 回退为纯文本。只替换代码行的内容，
// 保留主题依赖的 figure、行号、标记行和复制按钮结构。
hexo.extend.highlight.register('highlight.js', function (code, options) {
  const html = highlight.call(this, code, options);
  if (options.lang?.toLowerCase() !== 'promql') return html;

  const start = html.indexOf('<td class="code">');
  if (start < 0 || !html.includes('class="highlight plaintext"')) return html;

  const header = html.slice(0, start).replace('highlight plaintext', 'highlight promql');
  const lines = code.split(/\r?\n/);
  let index = 0;
  const body = html.slice(start).replace(/(<span class="line(?: marked)?">)[^<]*/g, (row, tag) => {
    // 对原始文本着色，由 Prism 转义，避免重复编码比较符和字符串。
    const line = prismHighlight(lines[index++], {
      lang: 'promql',
      lineNumber: false,
      stripIndent: false
    });
    const tokens = line.match(/<code[^>]*>([\s\S]*)<\/code>/);
    return tokens ? tag + tokens[1] : row;
  });
  return header + body;
});
