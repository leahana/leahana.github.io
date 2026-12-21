# 🐱 MamimiJa Nai

**记录技术思考与探索 · [oiiai.top](https://oiiai.top)**

---

👤 [查看完整个人信息 →](https://github.com/leahana)

[![Deploy](https://img.shields.io/badge/Deploy-Success-7aa2f7?style=flat-square&logo=githubactions&logoColor=white)](https://github.com/leahana/leahana.github.io/actions/workflows/deploy.yml)
[![Hexo](https://img.shields.io/badge/Hexo-8.1.1-7aa2f7?style=flat-square&logo=hexo&logoColor=white)](https://hexo.io/)
[![Theme](https://img.shields.io/badge/Theme-Kratos--Rebirth-7aa2f7?style=flat-square)](https://github.com/kratos-rebirth/kratos-rebirth)
[![License](https://img.shields.io/badge/License-CC%20BY--SA%204.0-7aa2f7?style=flat-square)](https://creativecommons.org/licenses/by-sa/4.0/)

---

## 📚 内容分类

| 分类 | 描述 |
|:-----|:-----|
| **设计模式** | Java 设计模式深入解析 |
| **后端技术** | Spring · MySQL · Redis 等解决方案 |
| **AI & Agent** | Agent 架构 · Prompt 工程 · API 管理 |
| **工具指南** | Obsidian · MCP · CLI 等效率工具 |
| **游戏 & 动漫** | 游戏、动漫相关思考 |
| **随想杂记** | 个人成长、思维方式 |

## 🚀 快速开始（开发者）

```bash
git clone --recurse-submodules https://github.com/leahana/leahana.github.io.git
cd leahana.github.io && git checkout hexo

pnpm install
cd themes/kratos-rebirth && pnpm install && pnpm run build && cd ../..

hexo server  # http://localhost:4000
```

---

## 🛠️ 技术信息

### 项目结构

```text
source/_posts/          # 博客文章
├── tech/
│   ├── ai/            # AI / Agent / Prompt
│   ├── backend/       # 后端技术
│   └── tools/         # 工具使用与实践
│       └── tracking/  # 工具更新追踪
├── design_patterns/   # 设计模式
├── gaming/            # 游戏相关
├── mindset/           # 思考随笔
└── docs/              # 内部文档
themes/kratos-rebirth/ # 主题子模块
```

### 命令速查

```bash
hexo server             # 本地开发
hexo generate           # 生成静态站点
hexo server --drafts    # 预览（含草稿）
hexo new post <title>   # 新建文章
```

### 发布时间与旧链接

本地和 GitHub Actions 都按北京时间（`Asia/Shanghai`）构建。
新文章按 `date: YYYY-MM-DD HH:mm:ss +0800` 填写首次发布时间。

时区修复前发布的文章沿用 [原始路径清单](config/published-post-paths.json)
中的网址，页面和归档显示北京时间。新文章自动按北京时间生成路径，
无需加入清单。旧环境首次切换时运行 `pnpm clean` 清除日期缓存，
再用 `pnpm build` 和 `pnpm check:dates` 验证。

### 本地图片管理

博客图库同时展示文章图床和站点主题素材。首次使用时，在博客根目录运行
以下命令。已有相邻的 `blog-images` 工作副本时，跳过克隆。

```bash
git clone -b dev https://github.com/leahana/blog-images.git ../blog-images
node bin/gallery/server.mjs
```

也可以运行 `pnpm images`。打开 [本地图库](http://127.0.0.1:4188)，
按 `/` 搜索文章、图片名或路径。用 `Ctrl+C` 停止前台服务。

- 图床图片按文章目录整理，复制链接时使用 jsDelivr 的 `@dev` 地址。
  已有镜像链接可正常识别，图库不会改写文章。
- 主题素材从 `source/images/theme/` 读取，复制站内路径。
- 点击图片查看尺寸、引用文件和行号。扫描范围为 `source` 下的 Markdown
  和主题配置。未找到引用不代表可以安全删除。
- 刷新按钮只重新扫描本机文件。需要同步远端时，在图床的 `dev` 分支
  检查工作区后运行 `git pull --ff-only`。

在图库中粘贴图片，或点击“导入图片”后拖入文件。选择目标文章，
填写文件名，如 `overview.webp`。支持 10 MB 以内的 PNG、JPEG 和 WebP。

- **自动压缩**。浏览器默认以 85% 质量将静态 PNG、JPEG 转为 WebP，
  保留尺寸，文件变小时才采用。可取消勾选以保留原格式。
  已有 WebP、动画 PNG 和超过 3200 万像素的图片保留原文件。
- **重复检测**。图床和主题素材按 SHA-256 对比文件内容。导入时同时
  检查原文件和转换结果，可复用链接或勾选另存。图库的“重复图片”
  显示内容完全相同的文件，不删除图片，也不判断画面相似度。
- **发布到 GitHub**。保存后从详情页发布当前图片，或从“待发布”中
  找到它。点击发布会直接提交并推送这一张到公开仓库
  `leahana/blog-images` 的 `dev` 分支。主题素材仍随博客发布。
  待发布状态按本地 `origin/dev` 计算，实际推送前会核对远端。
  同路径更新可能受 CDN 缓存影响，建议新图使用新文件名。

发布使用本机 Git 用户信息与已配置的 GitHub 凭据。无需在网页填写令牌。
图床必须使用 `origin` 远端和 `dev` 分支。若有其他未推送的提交或
远端更新，请先手动同步。推送失败时本地提交会保留，排除网络或凭据
问题后可从详情页重试同一张图片。

确认 CDN 链接可用后再发布博客。运行 `pnpm images:test` 可在临时仓库
验证导入、查重、引用检查和发布。测试只推送到临时本地仓库。

### 部署流程

```text
hexo 分支 → GitHub Actions → GitHub Pages
```

### 技术栈

| 组件 | 版本 |
|:-----|:-----|
| Hexo | 8.1.1 |
| Theme | Kratos-Rebirth |
| Runtime | Node.js 20 / pnpm 10 |
| Diagrams | Mermaid |
| CDN | jsDelivr |

---

**[← 回到 GitHub Profile](https://github.com/leahana)**

博客内容采用 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 许可协议
