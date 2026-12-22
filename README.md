<p align="center"><img src="frontend/build/icon.png" width="80" alt=""></p>

# HiJot

HiJot 把待办和随笔放在桌面悬浮球里。平时只显示待办数量，鼠标移上去就能记下一件事。记录保存在本机，无需注册。

**[下载 Windows x64 安装包](https://github.com/matinalab/HiJot/releases/latest)** · [全部版本](https://github.com/matinalab/HiJot/releases) · [反馈问题](https://github.com/matinalab/HiJot/issues)

在 Release 的 **Assets** 中选择 `HiJot.Setup.*.exe`，按向导安装。安装包包含运行环境，当前未做代码签名，Windows 可能显示“未知发布者”。

<p>
  <img src="docs/images/todo.png" width="320" alt="待办窗口：待完成和已完成分组">
  <img src="docs/images/essay.png" width="320" alt="随心记窗口：展开的读书会随笔">
</p>

## 第一次使用

- **看进度**：悬浮球显示未完成总数。有过期任务时显示“过期数 : 未完成总数”，例如 `2 : 5` 表示 5 件待办中有 2 件过期。
- **记待办**：悬停后点 📝，用右下角的 **+** 新建，设置截止时间后按 `Ctrl + Enter`。双击未完成任务可修改，点击圆圈可完成或恢复。
- **写随笔**：悬停后点 ✍️ 打开「随心记」，输入正文后按 `Ctrl + Enter` 保存。留空标题时会从正文提取，双击记录可编辑。
- **调整悬浮球**：按住拖动，右键打开配置，调整颜色、透明度和系统提醒。关闭随笔入口后，单击悬浮球直接打开待办。
- **隐藏或退出**：点击托盘图标可以隐藏或找回悬浮球。右键选择「退出」会停止应用和到期提醒。

## 备份与恢复

先从托盘退出 HiJot，再复制 `%APPDATA%\HiJot\hijot.db`。这个文件包含待办和随笔。恢复时先备份目标电脑上的同名文件，再用备份替换并重新启动。颜色、透明度和提醒开关保存在应用的本地存储中，单独复制数据库不会迁移这些偏好。

## 从源码运行

使用 [.nvmrc](.nvmrc) 指定的 Node.js 24.22.1 和随附的 npm。在仓库根目录执行：

```bash
git clone https://github.com/matinalab/HiJot.git
cd HiJot
npm ci
npm run setup
npm start
```

首次启动会下载 Electron。开发模式同时启动 NestJS、Vite 和 Electron，两个服务就绪后再打开窗口。退出应用会停止这组开发进程。

| 命令 | 用途 |
| --- | --- |
| `npm test` | 运行 Vitest，包括跨页读取和到期提醒测试 |
| `npm run build` | 编译后端、检查前端类型并生成渲染页面 |
| `npm run dist` | 在 Windows x64 构建安装包，输出到 `frontend/dist-electron/` |
| `npm run smoke` | 打包后以临时用户目录启动 HiJot.exe，检查待办、统计和随笔持久化 |

开发数据库为 `backend/hijot.db`。Vite 使用 `http://localhost:5173`，API 使用 `http://127.0.0.1:3000/api`。可参考 [backend/.env.example](backend/.env.example) 配置数据库。修改后端端口时，启动前同时设置环境变量 `VITE_API_BASE_URL`，例如 `http://127.0.0.1:3100`，不含 `/api`。

## 代码入口

| 文件或目录 | 职责 |
| --- | --- |
| [start.js](start.js) | 开发进程的启动与退出 |
| [frontend/main.js](frontend/main.js) · [preload.js](frontend/src/preload.js) | 窗口、托盘、系统通知和页面可用的 IPC 通道 |
| [frontend/backend.js](frontend/backend.js) | 启动内置服务，通过进程通信获取本次连接的端口和访问令牌 |
| [views](frontend/src/views) · [composables](frontend/src/composables) | Vue 页面、分页请求和到期提醒 |
| [backend/src](backend/src) | NestJS 接口、TypeORM 实体与 SQLite 存储 |
| [build-prod.js](frontend/scripts/build-prod.js) · [electron-builder.yml](frontend/electron-builder.yml) | 准备运行时和生产依赖，生成安装包 |

## 发布新版本

[Desktop 工作流](.github/workflows/desktop.yml) 在 PR 和推送到 main 时运行测试和构建。推送正式版标签时，它还会打包 Windows x64、启动打包后的程序验证读写，全部通过后才创建 GitHub Release 并附上安装包。

版本以 [frontend/package.json](frontend/package.json) 为准。以从 1.0.0 升级到 1.0.1 为例，在已同步的 main 分支执行：

```bash
npm version 1.0.1 --prefix frontend --no-git-tag-version
git add frontend/package.json frontend/package-lock.json
git commit -m "release: HiJot 1.0.1"
git push origin main
git tag v1.0.1
git push origin v1.0.1
```

标签必须与应用版本匹配。可在 [Actions](https://github.com/matinalab/HiJot/actions/workflows/desktop.yml) 查看进度。下载中断等临时故障可在原运行记录中重试失败任务；需要修改代码时使用新版本号。

设计灵感来自 [HiLoop](https://github.com/baday19/HiLoop)。项目采用 [MIT 许可证](LICENSE)。
