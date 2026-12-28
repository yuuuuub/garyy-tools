# Gary · 交付研发工程师（FDE）

[![Gary 的个人作品集](assets/works/portfolio.jpg)](https://garyy.top/)

[在线作品集](https://garyy.top/) · [互动导览](https://garyy.top/tour/) · [English](https://garyy.top/?lang=en) · [全部工具](https://garyy.top/tools/)

四个可以直接体验的浏览器项目。每篇项目笔记都附有操作示例和对应的实现代码。无需注册，也可以直接使用内置样例。

| 作品集 | 中文 | English |
| --- | --- | --- |
| 一页总览 | [中文 PDF](https://garyy.top/Gary-Portfolio.pdf) | [One-page PDF](https://garyy.top/Gary-Portfolio-EN.pdf) |
| 总览与四篇项目笔记 | [五页详版](https://garyy.top/Gary-Projects.pdf) | [Full portfolio](https://garyy.top/Gary-Projects-EN.pdf) |

## 试一试

| 项目 | 可复现的操作 | 实现 |
| --- | --- | --- |
| [月相历](https://garyy.top/tools/moon/#2026-06-25) | 打开 2026 年 6 月 25 日，北京时间 20 时的亮面比例为 82.6%。移动距离曲线下方的滑块，保存一张月相图。 | [项目笔记](https://garyy.top/work/moon/) · [月面投影](tools/moon/projection.js) · [光照渲染](tools/moon/surface.js) · [月历联动](tools/moon/moon.js) |
| [照片取色](https://garyy.top/tools/photo-palette/) | 在示例照片上点取颜色，用方向键微调，加入色板后切到 HSL，导出 CSS 和 PNG。 | [项目笔记](https://garyy.top/work/photo-palette/) · [取色与对比度](tools/photo-palette/colors.js) · [编辑与导出](tools/photo-palette/studio.js) |
| [发票智能整理](https://garyy.top/tools/invoice-organizer/#demo) | 三份示例合计 ¥1,600.50。将第一行号码改为 00001002，检查重复提示。恢复 00001001 后可导出原件和 CSV。 | [项目笔记](https://garyy.top/work/invoice-organizer/) · [解析与校验](tools/invoice-organizer/core.js) · [归档与导出](tools/invoice-organizer/ledger.js) |
| [周易卦典](https://garyy.top/tools/zhouyi/#gua-3) | 用拼音 `zhun` 查到水雷屯。点击卦图中的一爻读变卦，再后退回到原文。 | [项目笔记](https://garyy.top/work/zhouyi/) · [检索与阅读](tools/zhouyi/app.js) |

## 面试演示

- [开始作品导览](https://garyy.top/tour/) · [English tour](https://garyy.top/tour/?lang=en)。用左右方向键或下方缩略图切换作品。导览在当前页面保留操作进度，支持全屏的浏览器也可切换全屏。分享链接只含作品标识和语言，例如[直接体验发票校验](https://garyy.top/tour/?lang=en#invoice-organizer)。
- [打开交互预览](https://garyy.top/work/moon/#preview)。在任一项目笔记中点击截图，直接操作示例。桌面端能切换到 390 像素宽的手机视图，已修改的内容会保留到离开本页为止。
- 每篇笔记都可点击「打印笔记」单独打印或保存为 A4 PDF。二维码指向公开示例，不会带上个人输入。五页合订版可从首页「关于我」下载。
- [保存离线演示](https://garyy.top/#offline)。联网时在同一浏览器点击「保存到此设备」，看到「已就绪」后，即可断网访问首页、导览、四篇笔记、四个精选工具及示例，下载中英文单页 PDF。离线包约 5 MB，只保存公开资源。若提示旧版，点击「更新离线包」即可。下载失败会保留原有文件。移除它不会清除收藏、最近访问和浏览器已缓存的页面。
- 离线演示需要支持 Service Worker 的浏览器。设备可能在存储空间不足时清理缓存。出发前可打开同一入口检查保存状态，或直接携带 PDF。

## 本地运行

核心页面使用 HTML、CSS 和 JavaScript，第三方库与字体随站点提供。用 HTTP 服务打开仓库根目录即可，静态页面无需编译。

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

打开 [localhost:8080](http://localhost:8080/)。本地静态服务支持四个示例。可选的邮箱归档需要自行部署对应服务，AI 解读依赖 [Cloudflare Pages Functions](functions/api/) 的服务端配置。

## 代码导航

- [首页](index.html)负责作品展示，[项目笔记](work/)提供固定示例、界面截图与实现细节。[工具箱](assets/library.js)按名称、别名与说明排序，也支持收藏、最近使用和直接打开指定功能。
- [导览](tour/tour.js)按需载入[互动示例](tour/samples.js)，与完整项目共用月相计算、取色、PDF 解析和卦辞数据。打开月相和卦典时会带上当前日期或卦序。发票示例使用仓库内的虚构 PDF，编辑后的号码只留在当前页和主动导出的 CSV 中。
- 月相导览从 2026 年 6 月 25 日的已有封面开始。第一次更改日期时才下载高清纹理，先按计算结果画出明暗轮廓，后台线程完成投影后再补上细节。浏览器不支持 OffscreenCanvas 时，投影会在主线程分批执行。
- [公共导航](assets/kit.js)与[样式变量](assets/paper.css)管理语言、主题、移动菜单和键盘焦点。分享英文版时加上 `?lang=en`。部分传统文化工具及经典原文保留中文。
- [Service Worker](sw.js)在页面加载后缓存首页和目录，按访问情况保存静态资源。在线优先读取最新页面，断网或服务器返回 5xx 时可读取已保存的页面。404 会按原样显示。浏览器可能清理缓存，首次使用某个工具或导出功能时可能仍需联网。
- [部署流程](.github/workflows/)在 `main` 更新后发布到 Cloudflare Pages。修改离线资源清单时需同步更新缓存版本。清单中带 `?v=` 的 `/assets/` 文件会优先复用，更新文件时要一起递增页面和缓存清单中的版本号。

## 浏览器回归测试

[Playwright 检查脚本](.github/checks/portfolio.py)会启动临时本地服务器。默认检查手机与桌面宽度下的导航、搜索、作品导览、四个交互预览、示例和真实下载文件。`--sweep` 还会遍历工具箱，为其余每个工具执行一次代表性操作。

```sh
python3 -m pip install playwright
python3 -m playwright install chromium firefox webkit
python3 .github/checks/portfolio.py --widths 320,390,1440 --sweep
python3 .github/checks/portfolio.py --offline
python3 .github/checks/portfolio.py --browser firefox
python3 .github/checks/portfolio.py --browser webkit
```

`--offline` 会在全新浏览器环境中保存离线包，断网打开新标签页验证示例与导出，再测试网络恢复与离线包移除。测试只用内置示例和生成的色块。脚本会检查页面异常、横向溢出、意外的外部请求和错误响应，并解压发票归档核对 CSV 内容。静态测试服务器对可选的 AI 状态查询返回不可用。也可以加 `--base https://garyy.top` 检查部署后的站点。

### 生成五页作品集

在仓库根目录运行以下命令。脚本使用现有的一页版 PDF、首页的项目顺序和笔记的打印样式，检查页数、书签及公开链接后再写入合订版。

```sh
python3 -m pip install "pypdf>=6,<7" playwright
python3 -m playwright install chromium
python3 -B .github/checks/casebook.py
```

## 数据与边界

本地发票模式只解析文本 PDF 的第一页，扫描件需要手工补录。金额按分相加，导出前请对照原件。示例文件使用虚构数据。照片在本机缩放，最长边 1440 像素，透明区域按白底处理。月相图固定展示月球近面，未模拟月球天平动或观察地点的朝向。传统文化内容供学习与娱乐。

照片、发票和本地工具输入由浏览器处理。收藏、最近访问和偏好保存在设备上。外部搜索、邮箱归档、AI 解读只在使用相应服务时向其发送所需信息。

## 资料和许可

- 月相计算使用 [Astronomy Engine](https://github.com/cosinekitty/astronomy)（Don Cross，[MIT](tools/sky-wheel/LICENSE.txt)）。月面纹理取自 [NASA Scientific Visualization Studio · CGI Moon Kit](https://svs.gsfc.nasa.gov/4720/)，Ernie Wright，NASA / GSFC / Arizona State University（LROC）。站内使用了压缩纹理和据此绘制的月相图。
- 配色提取使用 [Color Thief](https://github.com/lokesh/color-thief)（[MIT](assets/vendor/color-thief-LICENSE.txt)）。文件处理使用 [PDF.js](https://github.com/mozilla/pdf.js)（[Apache 2.0](tools/invoice-organizer/vendor/pdfjs-LICENSE.txt)）和 [fflate](https://github.com/101arrowz/fflate)（[MIT](tools/invoice-organizer/vendor/fflate-LICENSE.txt)）。
- 卦典数据整理自 [Spiking Labs · Wengua](https://github.com/spikinglabs/wengua/tree/9f97a426c9459eabf41acfe08bf8cf14311b6353/data)，[整理后的数据](tools/zhouyi/book.js)沿用 [CC BY-SA 4.0](tools/zhouyi/LICENSE.txt)。卦象推导参照 [Wengua](tools/plum-oracle/LICENSE.txt) 和 [dsh-liuyao](tools/six-coins/NAJIA-LICENSE.txt)，均保留 MIT 许可。
- 拉丁字体 [Manrope](https://github.com/googlefonts/manrope) 采用 [SIL OFL 1.1](assets/vendor/manrope-LICENSE.txt)。PDF 二维码使用 [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator)（[MIT](assets/vendor/qrcode-generator-LICENSE.txt)）。复古电脑和示例建筑图由生成式图像工具辅助制作。

其他工具的来源和许可见各自页面及所在目录。各项素材和第三方代码遵循各自的授权条款。
