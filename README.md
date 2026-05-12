# 集味 Jiwei

小红书内嵌的 AI 收藏整理助手 Demo（React + Vite + Express）。

## 一键部署到 Render

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy)

> 把这个仓库推到你自己的 GitHub 后，把上面的按钮链接里 `repo=` 参数改成你的仓库地址，访客点击即可部署。
> 也可以登录 [render.com](https://render.com) → New + → **Blueprint** → 选你的仓库 → Apply。

## 三步部署到 Render（手动）

1. **把代码推到 GitHub**（任意公开仓库即可）
   ```bash
   git init
   git add .
   git commit -m "init: 集味 v4"
   git branch -M main
   git remote add origin https://github.com/<你的用户名>/jiwei.git
   git push -u origin main
   ```

2. **在 Render 创建 Web Service**
   - 登录 [render.com](https://render.com) → New + → **Web Service**
   - 选 **Public Git Repository**，粘贴你的 GitHub 仓库 URL
   - Render 会自动读到根目录的 `render.yaml`，所有配置自动填好
   - 点 **Create Web Service**

3. **等 3-5 分钟，构建完成后访问 `https://jiwei.onrender.com`**（具体子域名 Render 会自动分配）

## 本地开发

```bash
npm install
npm run dev   # → http://localhost:5000
```

## 构建

```bash
npm run build         # 产出 dist/public + dist/index.cjs
npm start             # 生产模式运行
```

## 项目结构

- `client/` — React + Vite 前端
- `server/` — Express 后端（目前只服务静态文件）
- `shared/` — 共享类型与模拟数据
- `dist/` — 构建产物（被 `.gitignore`）

## 技术栈

React 18 · Vite 7 · TypeScript · Tailwind CSS · Express 5 · Wouter · Framer Motion · Radix UI
