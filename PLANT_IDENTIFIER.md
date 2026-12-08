# 本地拍照识植物

独立入口为 plant-identify.html，也接入了现有 index.html 的拍照识植物页面。通过项目的静态网页服务器访问这两个入口。若本机已安装 Python，可以在本目录运行 `python -m http.server 8000`，然后打开 `http://localhost:8000/plant-identify.html`。

完整流程包括相机或相册选图、预览、浏览器内提取颜色与边缘分布、同参考图库比对、按相似度排序，以及无匹配或错误提示。独立页面的「试用银杏样片」可验证整条流程。参考库覆盖银杏、香樟和挪威槭，用户照片只在浏览器内处理。

## 移植给 Codex

复制 plant-identifier.js、plant-identify.html、plant-identify-demo.js 和 plant-identifier.js 中 catalog 列出的 assets/*.webp。想接入现有界面时，仅需加载核心脚本和参考照片，然后调用 `PlantIdentifier.identify(file, { signal })`。每个候选有 name、scientific、family 和 score。score 为参考图相似度，空数组表示没有候选超过阈值。

扩展植物时在 catalog 加入物种和经过核对的实拍样本。应使用不同光照、角度和背景的独立照片评估效果。当前算法以颜色和边缘布局比对，受取景、背景和季节变化影响，适合有限图库演示。微信原生小程序需把图片读取和像素提取移植为小程序 Canvas 接口。

## 全球植物资料

独立页面可以用中文名或学名查询 GBIF 植物名录。点击照片候选旁的「查植物资料」会自动填入学名并查询，同时生成 GBIF、百度、必应和 Google 搜索入口。联网查询只发送名称。拍照匹配范围仍由本地参考图库决定。

## BioCLIP 模型版

在本目录运行 `node plant-server.mjs`，打开 `http://127.0.0.1:8765/`。此地址下，照片经浏览器重新编码后传给绑定本机回环地址的 Node 服务，再由本机 BioCLIP 处理。模型服务与 Codex Skill 复用同一个脚本。普通静态服务器仍提供三种参考植物的轻量匹配。

需要 Node.js 和 Python。将 pybioclip 安装进虚拟环境，设置 BIOCLIP_BIN 为其中 bioclip.exe 的绝对路径。首次识别需下载 BioCLIP 2 权重，不需要 Pl@ntNet 识别密钥。模型输出植物候选，用户可在候选旁查询 GBIF。模型 API 仅用于开发机本地，微信原生客户端和远程手机需要单独部署可访问的 HTTPS 服务。

Windows PowerShell 安装与运行：

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install pybioclip==2.1.6
$env:BIOCLIP_BIN = (Resolve-Path .\.venv\Scripts\bioclip.exe).Path
node plant-server.mjs
```

Codex 项目技能位于 .agents/skills/plant-identify。直接调用可运行 `node .agents/skills/plant-identify/scripts/identify.mjs assets/ginkgo-leaf.webp`。

已将运行时放在项目 .model-runtime 时，可运行 `powershell -ExecutionPolicy Bypass -File .\start-plant-model.ps1`。本机已配置项目运行时的 Python 路径，也可用 -Python 指定解释器。启动后在浏览器打开控制台给出的本机网址。

默认使用同一个 BioCLIP 2 模型在 34 种常见植物中识别。要扩大识别范围，可在启动前设置 BIOCLIP_GLOBAL=1。该模式使用 TreeOfLife 的植物分类索引，首次另需下载约 2.66 GB 的分类嵌入及标签。名录查询覆盖范围独立于照片候选范围。
