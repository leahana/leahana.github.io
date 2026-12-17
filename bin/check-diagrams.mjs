#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const POSTS_DIR = path.join(ROOT, 'source', '_posts');
const PUBLIC_DIR = path.join(ROOT, 'public');

function walkFiles(dir, ext) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full, ext));
    } else if (entry.name.endsWith(ext)) {
      out.push(full);
    }
  }
  return out;
}

function countSourceMermaid() {
  let count = 0;
  for (const file of walkFiles(POSTS_DIR, '.md')) {
    const text = fs.readFileSync(file, 'utf8');
    let fence = null;
    for (const line of text.split(/\r?\n/)) {
      if (!fence) {
        const m = line.match(/^\s*(?:>\s*)*(`{3,}|~{3,})\s*(.*)$/);
        if (m) {
          fence = {
            ch: m[1][0],
            len: m[1].length,
            isMermaid: /^mermaid(?:\s|$)/i.test(m[2].trim()),
          };
        }
      } else {
        const closeRe = new RegExp(
          `^\\s*(?:>\\s*)*${fence.ch}{${fence.len},}\\s*$`,
        );
        if (closeRe.test(line)) {
          if (fence.isMermaid) count += 1;
          fence = null;
        }
      }
    }
  }
  return count;
}

function isPostHtml(filePath) {
  const rel = path.relative(PUBLIC_DIR, filePath).replace(/\\/g, '/');
  return /^\d{4}\/\d{2}\/\d{2}\/.+\/index\.html$/.test(rel);
}

function main() {
  if (!fs.existsSync(PUBLIC_DIR)) {
    console.error('❌ public/ directory not found. Run build first.');
    process.exit(1);
  }

  const expectedMermaid = countSourceMermaid();
  const htmlFiles = walkFiles(PUBLIC_DIR, '.html');
  const errors = [];

  let tabsCount = 0;
  let cardCount = 0;

  for (const file of htmlFiles) {
    const html = fs.readFileSync(file, 'utf8');
    const rel = path.relative(PUBLIC_DIR, file).replace(/\\/g, '/');

    if (/<pre\b[^>]*\bclass=["'][^"']*\bmermaid\b[^"']*["']/i.test(html)) {
      errors.push(`[${rel}] Found legacy <pre class="mermaid">`);
    }
    if (/<pre>\s*<code\b[^>]*\bclass=["'][^"']*\bmermaid\b[^"']*["']/i.test(html)) {
      errors.push(`[${rel}] Found unconverted <pre><code class="...mermaid...">`);
    }
    if (/mermaid@10\.6\.1/i.test(html)) {
      errors.push(`[${rel}] Found legacy mermaid@10.6.1 reference`);
    }

    const scriptMatches = html.matchAll(
      /<script\b[^>]*\bsrc=["']([^"']*)["'][^>]*>/gi,
    );
    let hasDeferredController = false;
    for (const m of scriptMatches) {
      const tag = m[0];
      const src = m[1];
      if (/\/others\/mermaid\.js(?:[?#]|$)/i.test(src)) {
        if (/\bdefer\b/i.test(tag)) {
          hasDeferredController = true;
        } else {
          errors.push(`[${rel}] /others/mermaid.js script tag is missing defer`);
        }
      } else if (/(?:^|[\/@])mermaid(?:\.min)?\.js(?:[?#]|$)/i.test(src)) {
        errors.push(`[${rel}] Found stray blocking mermaid script: ${src}`);
      }
    }

    const metaMatches = html.matchAll(
      /<meta\b[^>]*(?:name=["']description["']|property=["']og:description["'])[^>]*>/gi,
    );
    for (const m of metaMatches) {
      if (/\b(?:graph\s+(?:TD|TB|LR|RL)|sequenceDiagram|flowchart\s+(?:TD|LR))\b/.test(m[0])) {
        errors.push(`[${rel}] Mermaid source leaked into meta description`);
      }
    }

    if (isPostHtml(file)) {
      const fileTabs = (html.match(/data-diagram-tabs\b/g) || []).length;
      const fileCards = (html.match(/<div\s+class=["']kr-diagram-card["']>/g) || []).length;
      tabsCount += fileTabs;
      cardCount += fileCards;

      if ((fileTabs > 0 || fileCards > 0) && !hasDeferredController) {
        errors.push(`[${rel}] Diagram post missing deferred /others/mermaid.js`);
      }
    }
  }

  const totalRendered = tabsCount + cardCount;
  if (totalRendered !== expectedMermaid) {
    errors.push(
      `Diagram count mismatch: source has ${expectedMermaid} mermaid blocks, rendered ${totalRendered} (${tabsCount} tabs + ${cardCount} cards)`,
    );
  }

  console.log(
    `📊 Diagram check: ${htmlFiles.length} HTML files scanned | source=${expectedMermaid}, tabs=${tabsCount}, cards=${cardCount}, total=${totalRendered}`,
  );

  if (errors.length > 0) {
    console.error('❌ Diagram check failed:');
    for (const err of errors.slice(0, 30)) {
      console.error(`   - ${err}`);
    }
    if (errors.length > 30) {
      console.error(`   ... and ${errors.length - 30} more`);
    }
    process.exit(1);
  }

  console.log('✅ All diagram checks passed!');
}

main();
