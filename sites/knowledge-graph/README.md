# MamimiJa Nai 知识图谱

## 博客内的图谱

从博客导航的「更多 → 知识图谱」打开 `/knowledge-graph/`。
运行 `pnpm dev` 可本地预览，`pnpm build` 会自动生成
`public/knowledge-graph/index.html`。现有 GitHub Actions 会随博客一起发布。

`scripts/knowledge-graph.js` 从本轮 Hexo 路由读取主题生成的
`search-index.json`。文章、标签、关联和原文路径随索引一起更新。
保留 Kratos 的本地搜索及文章索引即可，不需要单独部署或同步图谱。
开发时修改文章后刷新图谱页即可，修改生成器脚本后需要重启开发服务器。

## 切换图谱布局

画布顶部可以切换布局。切换时会保留分类、标签和选中文章，并重新适配视野。
浏览器用 `mamimi:graph-layout` 记住布局，配色单独保存。

| 布局 | 用法 |
| --- | --- |
| 力导向图 | 拖动节点牵引邻居，滑块调节间距。停稳后停止计算。 |
| 聚类图 | 各分类的位置相对固定，可拖动单个节点调整位置。 |
| 树状图 | 点击分类折叠或展开分支。用分支下的左右箭头翻页。 |
| 星图 | 拖动星点旋转轨道。点中心或「自动旋转」开始或暂停。 |

在树状图里搜索文章会自动展开对应分支并定位到所在页。
「恢复布局」可还原节点位置、分支、星轨角度和间距。
系统启用减弱动画时，切换直接完成，力导向图会先计算好位置再显示。

四种布局读取同一份数据。统计包含当前筛选范围内的所有标签和文章对。
力导向图在超过 12 篇时只画共享标签，星图外圈只画高频共享标签，
树状图按分类展示文章。搜索仍覆盖全部标签，文章详情也保留完整标签。

在 [views.js](views.js) 里把 `defaultLayout` 改成 `force`、`cluster`、
`tree` 或 `orbit` 可设置新访客的默认布局。扩展布局时，在 `layouts`
注册名称、图标、提示和构造函数。新增脚本需在 [render.cjs](render.cjs)
的 `views.js` 前加载。沿用 [layout.js](layout.js) 的节点与连线结构即可
复用画布渲染、命中检测和文章详情。可选的 `tick` 返回是否需要下一帧。

### 设计参考

交互参考 [D3 力模拟][force]、[可折叠树][tree]、[径向布局][orbit] 和
[Obsidian 关系图谱][obsidian]。布局计算和绘制均在本地完成，未引入运行时依赖。

[force]: https://d3js.org/d3-force/simulation
[tree]: https://observablehq.com/@d3/collapsible-tree
[orbit]: https://observablehq.com/@d3/radial-tree
[obsidian]: https://obsidian.md/help/plugins/graph

## 切换与扩展主题

右上角的「主题」菜单可选「跟随主站」「晴空玻璃」「暮色玻璃」和
「原版星图」。切换时保留筛选、缩放和当前文章。浏览器用
`mamimi:graph-theme` 记住选择，图谱仅读取主站的 `user-color-scheme`。
主站未指定明暗时跟随系统。离线文件与主站不共享偏好。

在 [themes.js](themes.js) 中管理整套外观。

- 改 `defaultPreset` 可切换新访客的默认主题。可选 `auto` 或任一预设键。
  读者已保存的选择优先。
- 改 `blogPresets` 可为「跟随主站」指定亮色和暗色预设。
- 新增主题时，把下面这项放入 `presets`，例如放在 `day` 前。
  重新生成后菜单会自动添加「松林」，无需修改布局或绘图代码。

```js
forest: {
  name: '松林',
  scheme: 'light',
  tokens: {
    ...daylight,
    page: 'linear-gradient(145deg, #f2f8eb, #c4e4d7)',
    accent: '#20795e',
    accentInk: '#10583f',
    backend: '#217f68',
    radius: '10px',
    edgeAlpha: 0.62,
  },
},
```

浅色用 `daylight`，深色可继承 `twilight`。CSS 和画布共用这组配置。
`page` 控制整页背景，`sheet` 控制图谱底色，`panel` 与 `raised` 控制面板。
分类色与 `tag` 用六位十六进制色值，`hubFade`、`aura` 和 `glow` 用两位
十六进制透明度。修改后在开发服务器刷新预览，离线版需重新生成。

## 独立离线预览

在博客仓库根目录执行以下命令。需要 Node.js 20 或更高版本，无额外依赖。

```sh
node sites/knowledge-graph/build.mjs
node --test sites/knowledge-graph/*.test.mjs
```

`build.mjs` 读取已有的 `public/search-index.json`，生成可用浏览器直接打开的
`sites/knowledge-graph/dist/index.html`。这个离线文件可能含未发布文章的摘要，
不会随博客发布。离线版用本地 Git 的 `origin/gh-pages:search-index.json`
快照匹配已发布的原文，找不到唯一匹配项时不提供外链。

## 数据口径

- 仅收录带标题和日期路径的文章。工具更新归入开发工具。
- 主题图标连接所属文章，实心点是文章，较小的点代表标签。
- 同一标签忽略英文大小写及空格和连字符差异。两篇文章有共同标签即为一对关联。
- 筛选后的统计只计算当前可见文章。详情会列出整个博客内的关联文章。
