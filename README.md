# 小学汉字卡片生成器（Vue 3 + Node.js）

一个“小学一至六年级生字卡片”预览与批量出图项目：
Node.js 提供汉字数据接口，Vue 3 负责预览排版，点击一次按钮即可把当前年级的全部汉字按每页 3 个字依次生成为多张图片，并打包成 zip 下载。

## 功能一览

- **一到六年级生字数据，一个年级一个文件**：`server/data/grade1.js` ~ `server/data/grade6.js`（共 2487 个生字：288 / 499 / 500 / 500 / 400 / 300）。
- **每个汉字包含 6 项属性**：拼音、笔划（笔顺名称与笔顺形状）、笔画数、组词、结构、部首（含部首笔画），另外记录该字所属的册与课，方便追查。
- **预览页面每页显示 3 个汉字**：字帖版式（宽 800px、白底，版式规格参照 `design/html/index.html`），每个汉字一行横行，排版为「左侧楷体大字方框 → 笔顺（SVG 累积笔顺）→ 结构 / 部首 / 组词（顿号文本）→ 拼音 + 7 格空白拼音练习格 → 2 行 × 10 列 72×72 描红格（首行浅绿范字、次行空白）」，鲜绿框线 + 十字虚线，页头含册次标题与姓名/日期填写栏。
- **拼音放在四线三格上**：使用真正的四条线三格结构，声调符号落在上格，字母主体落在中格，符合小学拼音书写习惯。
- **年级下拉框 + 一键生成**：选择年级后点击“一键生成全部图片”，会按页依次渲染并截图，最后自动打包为 zip 下载（可取消，支持 PNG / JPG、2 倍 / 3 倍清晰度）。
- **额外能力**：导出当前页图片、导出该年级数据（JSON / CSV）、Node 端搜索接口。
- **笔划用 SVG 一笔一画展示**：课本式累积笔顺图（第 N 格 = 前 N-1 笔黑色 + 第 N 笔红色），数据来自 hanzi-writer-data（MakeMeAHanzi，ARPHICPL 许可），由 `npm run data:strokes` 离线生成。

## 项目结构

```
.
├── package.json                 # 工作区根：一键脚本（dev / build / start / data:*）
├── server/                      # Node.js 服务端
│   ├── data/
│   │   ├── grade1.js            # 一年级汉字数据（独立文件）
│   │   ├── grade2.js  ...  grade6.js
│   │   ├── strokes/             # 逐笔 SVG 路径（gradeN.json，build-strokes.js 生成）
│   │   └── summary.json         # 生成时间 / 数据来源 / 各年级字数
│   ├── scripts/
│   │   ├── fetch-curriculum.js  # 抓取统编版 1-6 年级 12 册生字表快照
│   │   ├── extract-word-dict.js # 提取组词候选词库快照（含词频权重）
│   │   ├── build-data.js        # 由快照生成 data/gradeN.js
│   │   ├── build-strokes.js     # 从 hanzi-writer-data 抽取逐笔 SVG 路径（含 y 轴翻转烘焙、笔画数校验）
│   │   └── sources/             # curriculum.json / word-dict.txt.gz / words-overrides.json
│   └── src/
│       ├── index.js             # Express 接口 + 静态托管前端产物
│       └── data/index.js        # 数据装载与索引
└── web/                         # Vue 3 + Vite 前端
    ├── src/App.vue              # 年级下拉框、一键生成、进度、翻页
    ├── src/components/
    │   ├── CardPage.vue         # 一页 = 3 行字帖（800px 宽、高度自适应，含册次标题/姓名/日期页头）
    │   ├── CharacterCard.vue    # 单个字帖行（大字方框 + 笔顺 + 结构/部首/组词 + 拼音行 + 描红格）
    │   ├── StrokeSteps.vue      # SVG 累积笔顺（第 N 字 = 前 N-1 笔黑 + 第 N 笔红）
    │   └── PinyinLines.vue      # 拼音四线三格（独立组件，当前字帖行未使用）
    └── src/utils/export-images.js  # html2canvas 逐页截图 + JSZip 打包
```

## 快速开始

```bash
npm install          # 安装依赖（工作区会同时装 server 与 web）
npm run dev          # 开发模式：Node 接口 http://localhost:8001，Vite 页面 http://localhost:8000
```

打开 <http://localhost:8000> 即可看到预览页。开发模式下 Vite 会把 `/api` 代理到 Node 接口（默认 8001）。

> 端口说明：前端 8000（被别的程序占用时 Vite 会自动往后找，以终端打印的地址为准）；
> 接口固定 8001，不和前端抢端口。若要改接口端口，见文末「常见问题」。

生产模式（Node 同时托管前端产物）：

```bash
npm run build        # 打包前端到 web/dist
npm start            # 打开 http://localhost:8001
```

## 汉字数据格式

`server/data/grade1.js`（节选）：

```js
const grade1 = [
  {
    char: '好',
    pinyin: 'hǎo',
    pinyinAll: ['hǎo', 'hào'],       // 多音字
    strokeCount: 6,                  // 笔画数
    strokes: ['𡿨', '丿', '一', '㇇|乛', '亅', '一'], // 笔划：笔顺形状
    strokeNames: ['撇点', '撇', '横', '横撇', '竖钩', '横'], // 笔划：笔顺名称
    radical: '女',                   // 部首
    radicalCount: 3,                 // 部首笔画
    structure: '左右',            // 结构
    words: ['好人', '好看', '好像', '好学'], // 组词
    volume: '上册',
    lesson: '第某某课',
  },
  // ...
];
export default grade1;
```

> `strokes` 保留的是笔顺形状（部分字形含“横撇|横钩”这类异体写法）。卡片上的笔顺以 SVG 图形展示
> （数据在 `server/data/strokes/gradeN.json`）；某字 SVG 数据缺失或笔画数与 `strokeCount` 不一致时，
> 自动回退为 `strokeNames` 文字展示并在控制台告警。

## HTTP 接口（Node.js）

| 接口 | 说明 |
| --- | --- |
| `GET /api/health` | 健康检查 |
| `GET /api/grades` | 六个年级的列表与字数统计 |
| `GET /api/grades/:level` | 某个年级的全部汉字（`level` 为 1~6） |
| `GET /api/grades/:level/strokes` | 某个年级的逐笔 SVG 路径（`{字: [path, …]}`，未生成时为 `null`） |
| `GET /api/chars/:char` | 单个汉字详情（跨年级） |
| `GET /api/search?q=` | 按汉字 / 拼音前缀 / 组词 / 部首搜索 |
| `GET /api/grades/:level/export?format=json\|csv` | 导出该年级数据文件 |

示例：<http://localhost:5274/api/grades/1>

## 重新生成汉字数据

数据已随项目生成好，直接改 `server/data/gradeN.js` 也能生效；需要整体重建时：

```bash
npm run data:fetch   # 抓取统编版 12 册生字表快照（需要联网，写入 scripts/sources/curriculum.json）
npm run data:dict    # 从 segmentit 词库提取组词候选快照（写入 scripts/sources/word-dict.txt.gz）
npm run data:build   # 生成 server/data/grade1.js ~ grade6.js
npm run data:strokes # 生成 server/data/strokes/gradeN.json（逐笔 SVG 路径，离线，依赖 hanzi-writer-data）
```

### 数据来源与处理

- **生字表**：统编版（人教版）小学语文一至六年级 12 册生字表，来自 GitHub 仓库
  [baileexing/LowerSchoolChineseLearning](https://github.com/baileexing/LowerSchoolChineseLearning)，
  由 `scripts/fetch-curriculum.js` 抓取为本地快照（`scripts/sources/curriculum.json`）。
- **属性数据**：拼音（含多音字）、笔顺、笔画数、部首、结构、组词均来自
  [cnchar](https://github.com/theajack/cnchar) 汉字库（`cnchar-poly` / `cnchar-order` / `cnchar-radical` / `cnchar-words`）。
- **笔顺 SVG 路径**：来自 [hanzi-writer-data](https://www.npmjs.com/package/hanzi-writer-data)（MakeMeAHanzi 衍生数据，
  ARPHICPL 字体许可），由 `scripts/build-strokes.js` 抽取并把 y 轴翻转直接烘焙进 path 坐标
  （前端零 transform，兼容 html2canvas 截图导出）。
- **组词筛选**：先用 cnchar 词典中“由本项目生字表汉字组成、且生字在词首”的词作为第一梯队，
  不足时再用 [segmentit](https://github.com/linonetwo/segmentit)（MIT）词库按词频权重补足，
  并过滤人名（0x0080 标记）、公文/虚词搭配与冷僻词。
- **人工校订**：`server/scripts/sources/words-overrides.json` 收录了一年级全部生字以及若干易错字的组词。
  如果发现某个字的组词不理想，直接在该文件里加一条（如 `"绒": ["绒毛", "羽绒", "丝绒", "呢绒"]`）后执行 `npm run data:build` 即可。
- **已知取舍**：组词是机器筛选 + 人工校订的结果，并非课本原句；笔划以 SVG 累积笔顺图展示（个别字若缺数据则回退为笔顺名称文字）；生字表以“会写字”为主。

## 批量出图说明

1. 顶部选择年级（会显示该年级字数与将生成的图片数）。
2. 可选格子样式（米字格 / 田字格 / 无格）、清晰度（2 倍 / 3 倍）、图片格式（PNG / JPG）。
3. 点击 **一键生成全部图片**，弹出进度弹窗（环形进度条显示百分比与 `已完成 / 总数`）；
   页面在移出视口的离屏容器里逐页渲染截图，**主预览区保持当前页不跳动**；
   期间可以点弹窗里的 **取消**，已生成的图片仍会打包下载。
4. 完成后自动下载 `一年级汉字卡片_共96张.zip`，其中每张图片命名如 `一年级汉字卡片_第001张.png`。

参考耗时：一年级 288 字 = 96 张图片，PNG（2 倍）约 27 MB，本机约 10 秒完成；
三年级 500 字 = 167 张图片。

## 端到端验证（可选）

```bash
npm run build && npm start          # 终端 A（接口/页面在 5274）
node tools/verify-export.mjs        # 终端 B：验证单页导出
node tools/verify-export.mjs --full # 再验证整年级批量出图 + 检查 zip 内图片数量
```

脚本会用本机 Chrome / Edge 无头模式打开预览页，实际点击按钮并把生成的图片保存到 `work/downloads/`。
若页面不在默认端口，可用 `PREVIEW_URL=http://localhost:5274/ node tools/verify-export.mjs` 指定。

## 常见问题

**1）`npm run dev` 时出现 `[server] Failed running 'src/index.js'`**

99% 是**端口被占用**：终端往上翻能看到 `Error: listen EADDRINUSE: address already in use :::8001`。
多数情况是已经有一个实例在跑（比如之前 `npm start` 的窗口没关，或另一个终端在跑 `npm run dev`）。

```powershell
# 查看谁占用了 8001
netstat -ano | findstr :8001
# 结束该进程（把 <PID> 换成上面查到的数字）
taskkill /PID <PID> /F
```

也可以直接换端口启动（前端代理跟着一起换）：

```powershell
$env:PORT=8002; $env:API_PORT=8002; npm run dev
```

**2）为什么前端跑到 8001/8002 去了？**

Vite 默认端口 8000 被其它程序占用时会自动往后找。注意 8001 正好是接口端口：
若 Vite 抢在 Node 服务之前占了 8001，接口会启动失败（报 EADDRINUSE）。
这种情况先腾出 8000，或按上一条给接口换个端口；前端无论在哪个端口，都以终端打印的地址为准。

**3）批量出图会不会卡住？**

出图完全在浏览器里完成（html2canvas），生成过程中请保持页面在前台、不要关闭标签页；
卡住时可以点「取消」，已生成的图片仍会打包下载。

## 环境说明

- Node.js ≥ 18（开发环境使用 Node 24）。
- 前端脚本使用 `vite --configLoader native`（Vite 6.1+ 支持），避免额外配置加载器；
  如果你的 Vite 版本不支持该参数，把 `web/package.json` 里的 `--configLoader native` 去掉即可。
- 出图完全在浏览器端完成（html2canvas + JSZip），Node 端只负责数据，因此在没有图形库的服务器上也能正常运行。
