<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/drive/1en0NWGXS-azhM4NZoSBaOJzqHTxkbCaU

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`
## 项目概览

- 前端框架：`React` + `Vite` + `TypeScript`
- UI：Tailwind CDN（`index.html:7`），图标库 `lucide-react`
- 开发地址：`http://localhost:3333/`（`vite.config.ts`）
- 默认后端：`http://localhost:3000/api/v1`（`constants.ts` 中 `DEFAULT_SPEC.servers[0].url`）
- 响应规范：统一使用 `BaseResponse`，成功判定为 `code = 0`

## 功能特性

- OpenAPI 导入与合并：支持在界面导入 3.0+ JSON 并与当前规范增量合并
- 自动登录：调用 `/auth/login` 获取 token；当 `code=0` 视为成功并提取常见字段（`token`、`access_token` 等）
- 参数构建：自动生成请求体示例，支持路径参数与查询参数分离输入
- 响应展示：统一解析 `BaseResponse` 并以绿色/红色状态卡显示结果与耗时
- 一致性细节：HTTP 方法徽章宽度统一（GET/POST/DELETE/PATCH/PUT）

## 快速开始

- 安装依赖：`npm install`
- 启动开发：`npm run dev` → 打开 `http://localhost:3333/`
- 生产构建：`npm run build` → 预览：`npm run preview`（默认 `http://localhost:4173/`）

## 配置与环境

- 环境变量：可选 `GEMINI_API_KEY`，已通过 `vite.define` 注入为 `process.env.GEMINI_API_KEY`
- 端口与主机：在 `vite.config.ts` 修改 `server.port` 与 `server.host`
- 后端地址：在 `constants.ts` 的 `DEFAULT_SPEC.servers` 修改后端基地址；或在界面导入新的 OpenAPI JSON 覆盖 `servers.url`

## 使用说明

- 左侧选择接口；中部配置参数/请求体；点击“发送请求”
- 成功响应：当 `code=0`，状态卡显示绿色与勾号；否则显示红色与感叹号
- 认证状态：底部显示登录状态与日志；如无法连接后端，将使用 mock/fallback 以演示

## 常见问题

- 局域网地址显示：绑定 `localhost` 后只显示本机地址；如需局域网访问，将 `host` 改为 `0.0.0.0`
- 跨域：请在后端开启允许 `http://localhost:3333` 的 CORS
- Git 推送失败：确认使用纯净远程 URL（不含反引号），或改用 SSH 密钥认证
### [2025-11-25] 变更记录
- **变更模块**：index.css、App.tsx、vite.config.ts
- **架构调整**：
  - 统一响应成功判定为 `code=0`，更新成功样式与图标
  - 开发服务器绑定到 `localhost:3333`
  - 新增缺失的全局样式资源以消除构建阶段的缺失警告
  - 统一 HTTP 方法徽章宽度（GET/POST/DELETE 等）以保证对齐一致性
- **联动影响**：自动登录成功逻辑依赖 `code=0`；`vite dev` 访问地址变更为 `http://localhost:3333/`
- **遇到的问题**：构建警告 `/index.css` 不存在；通过新增最小化样式文件解决。构建与开发服务均验证通过。

### [2025-11-25] 变更记录（离线本地化）
- **变更模块**：`index.html`、`index.css`、`tailwind.config.cjs`、`postcss.config.cjs`
- **架构调整**：
  - 去除在线 `Tailwind CDN` 与 `ImportMap`，改为本地 `tailwindcss + postcss + autoprefixer` 构建
  - 使用 `@fontsource/inter` 与 `@fontsource/jetbrains-mono` 自托管字体，保持当前排版与字重效果
  - 将字体与滚动条样式迁移至本地 `index.css`，以便断网情况下视觉一致
- **联动影响**：Vite 构建自动打包字体文件；所有依赖从 `node_modules` 解析，不再访问外部 CDN
- **遇到的问题**：`postcss.config.js` 在 ESM 环境报错，改为 `postcss.config.cjs`；Tailwind `content` 范围调整为 `./index.html` 与 `./*.{ts,tsx}` 以避免误匹配 `node_modules`。
