'use strict';

// Hexo 根据进程与站点的时差调整日期。解析带 +0800 的文章前先统一时区。
process.env.TZ = hexo.config.timezone;

// 首次修复前 gh-pages 的实际路径。只对这批文章沿用旧地址。
const paths = require('../config/published-post-paths.json');
const withoutDate = path => path.replace(/^\d{4}\/\d{2}\/\d{2}\//, '');
const published = new Map(paths.map(path => [withoutDate(path), path]));

// 在 Hexo 内置过滤器（优先级 10）生成路径之后匹配完整 slug。
hexo.extend.filter.register('post_permalink', path => {
  return published.get(withoutDate(path)) ?? path;
}, 20);
