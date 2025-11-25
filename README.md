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
### [2025-11-25] 变更记录
- **变更模块**：index.css、App.tsx、vite.config.ts
- **架构调整**：
  - 统一响应成功判定为 `code=0`，更新成功样式与图标
  - 开发服务器绑定到 `localhost:3333`
  - 新增缺失的全局样式资源以消除构建阶段的缺失警告
  - 统一 HTTP 方法徽章宽度（GET/POST/DELETE 等）以保证对齐一致性
- **联动影响**：自动登录成功逻辑依赖 `code=0`；`vite dev` 访问地址变更为 `http://localhost:3333/`
- **遇到的问题**：构建警告 `/index.css` 不存在；通过新增最小化样式文件解决。构建与开发服务均验证通过。
