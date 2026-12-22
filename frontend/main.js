const { app, dialog, Menu, BrowserWindow, ipcMain, Tray, nativeImage, Notification } = require("electron");
const path = require("path");
const { launchBackend } = require('./backend');

// ============================================
// 配置常量
// ============================================
const CONFIG = {
  floatBall: {
    width: 76,
    height: 36,
  },
  todo: {
    width: 350,
    height: 500,
  },
  essay: {
    width: 350,
    height: 500,
  },
  config: {
    width: 350,
    height: 500,
  },
  viteDevServer: 'http://localhost:5173',
  iconPath: path.join(__dirname, 'src/assets/note.png'),
  preloadPath: path.join(__dirname, 'src/preload.js'),
};

// ============================================
// 后端服务管理
// ============================================
let backend;
let connection;
ipcMain.on('backend-connection', event => {
  event.returnValue = connection ?? null;
});

// ============================================
// 全局状态
// ============================================
const windows = {
  floatBall: null,
  todo: null,
  essay: null,
  config: null,
};

let tray = null;
let updates;
let ready = false;
let topFlag = true;

// 设置应用用户模型ID
app.setName('HiJot')
if (process.platform === 'win32') {
  app.setAppUserModelId('com.hijot.app');
}

// ============================================
// 单实例锁
// ============================================
if (!app.requestSingleInstanceLock()) {
  app.quit();
  process.exit(0);
} else {
  app.on('second-instance', () => {
    if (!ready) return;
    const allWins = BrowserWindow.getAllWindows();
    if (allWins.length) {
      const mainWin = allWins[0];
      if (mainWin.isMinimized()) mainWin.restore();
      mainWin.focus();
    } else {
      windows.floatBall = createWindow('floatBall');
    }
  });
}

// 判断是否为开发环境
const isDev = !app.isPackaged;

const windowConfigs = {
  floatBall: {
    width: CONFIG.floatBall.width,
    height: CONFIG.floatBall.height,
    type: 'toolbar',
    frame: false,
    resizable: false,
    transparent: true,
    alwaysOnTop: true,
    show: true,
    hash: '',
    devTools: false,
  },
  todo: {
    width: CONFIG.todo.width,
    height: CONFIG.todo.height,
    frame: true,
    resizable: true,
    transparent: false,
    alwaysOnTop: false,
    show: true,
    hash: 'todo',
    devTools: true,
    removeMenu: true,
  },
  essay: {
    width: CONFIG.essay.width,
    height: CONFIG.essay.height,
    frame: true,
    resizable: true,
    transparent: false,
    alwaysOnTop: false,
    show: true,
    hash: 'essay',
    devTools: false,
    removeMenu: true,
  },
  config: {
    width: CONFIG.config.width,
    height: CONFIG.config.height,
    frame: false,
    resizable: false,
    transparent: true,
    alwaysOnTop: false,
    show: true,
    hash: 'config',
    devTools: false,
    removeMenu: true,
  },
};

/**
 * 创建窗口工厂函数
 */
function createWindow(type, parentWin = null) {
  const config = windowConfigs[type];
  if (!config) {
    console.error(`[HiJot] 未知窗口类型: ${type}`);
    return null;
  }

  const winOptions = {
    width: config.width,
    height: config.height,
    frame: config.frame,
    resizable: config.resizable,
    transparent: config.transparent,
    alwaysOnTop: config.alwaysOnTop,
    show: config.show,
    icon: CONFIG.iconPath,
    webPreferences: {
      preload: CONFIG.preloadPath,
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  };

  // 配置窗口特殊处理
  if (type === 'config' && parentWin) {
    winOptions.parent = parentWin;
    winOptions.modal = true;
  }

  if (config.type) {
    winOptions.type = config.type;
  }

  const win = new BrowserWindow(winOptions);

  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', event => event.preventDefault());

  // 加载内容
  if (isDev) {
    const url = config.hash 
      ? `${CONFIG.viteDevServer}#${config.hash}` 
      : CONFIG.viteDevServer;
    win.loadURL(url);
    if (config.devTools) win.webContents.openDevTools({ mode: 'detach' });
  } else {
    if (config.hash) {
      win.loadFile(path.join(__dirname, 'dist/index.html'), { hash: config.hash });
    } else {
      win.loadFile(path.join(__dirname, 'dist/index.html'));
    }
  }

  // 移除菜单
  if (config.removeMenu) {
    win.setMenu(null);
  }

  return win;
}

// ============================================
// 系统托盘
// ============================================
function createTray() {
  const icon = nativeImage.createFromPath(CONFIG.iconPath);
  if (process.platform === 'win32') {
    icon.setTemplateImage(false);
  }
  
  tray = new Tray(icon);
  tray.setToolTip('HiJot');
  
  if (!isDev && process.platform === 'win32') {
    const { createUpdates, hasPublisher } = require('./updates');
    updates = createUpdates({
      updater: require('electron-updater').autoUpdater,
      signed: hasPublisher(process.resourcesPath),
      version: app.getVersion(),
      dialog,
      openExternal: url => require('electron').shell.openExternal(url),
      refresh: () => tray.setContextMenu(createContextMenu()),
      notify: (version, click) => {
        if (!Notification.isSupported()) return;
        const notification = new Notification({
          title: 'HiJot 有新版本',
          body: '点击查看 v' + version + ' 的更新选项。',
          icon: CONFIG.iconPath,
        });
        notification.on('click', click);
        notification.show();
      },
    });
    updates.start();
    app.once('before-quit', updates.stop);
  }
  tray.setContextMenu(createContextMenu());
  
  tray.on('click', () => {
    if (windows.floatBall) {
      if (windows.floatBall.isVisible()) {
        windows.floatBall.hide();
      } else {
        windows.floatBall.show();
      }
    } else {
      windows.floatBall = createWindow('floatBall');
    }
  });
}

/**
 * 创建右键菜单
 */
function createContextMenu() {
  const menuTemplate = [
    {
      label: "配置",
      click: () => {
        if (windows.config) {
          windows.config.close();
          windows.config = null;
        }
        windows.config = createWindow('config');
        windows.config.on("close", () => {
          windows.config = null;
        });
      },
    },
    {
      label: "置顶/取消",
      click: () => {
        topFlag = !topFlag;
        if (windows.floatBall) {
          windows.floatBall.setAlwaysOnTop(topFlag);
        }
      },
    },
  ];

  if (updates) {
    menuTemplate.push({ type: 'separator' }, updates.menuItem(), { type: 'separator' });
  }

  // 开发环境添加开发者工具选项
  if (isDev) {
    menuTemplate.push({
      label: "开发者工具",
      click: () => {
        if (windows.floatBall) {
          windows.floatBall.webContents.openDevTools({ mode: "detach" });
        }
      },
    });
  }

  menuTemplate.push(
    {
      label: "退出",
      click: () => {
        app.quit();
      },
    }
  );

  return Menu.buildFromTemplate(menuTemplate);
}

// ============================================
// 应用生命周期
// ============================================
function reportFailure(error) {
  dialog.showErrorBox('HiJot 无法连接本地服务', error.message);
  app.quit();
}

app.whenReady().then(async () => {
  if (isDev) {
    const waitOn = require('wait-on');
    const api = process.env.VITE_API_BASE_URL || 'http://127.0.0.1:3000';
    await waitOn({
      resources: [CONFIG.viteDevServer, api + '/api/todo/stats'],
      timeout: 60000,
    });
  } else {
    backend = launchBackend(process.resourcesPath, path.join(app.getPath('userData'), 'hijot.db'), reportFailure);
    connection = await backend.ready;
  }

  ready = true;
  windows.floatBall = createWindow('floatBall');
  createTray();
}).catch(reportFailure);

app.on("window-all-closed", () => {
  // 保持应用运行（托盘模式）
});

app.on("activate", () => {
  if (ready && BrowserWindow.getAllWindows().length === 0) {
    windows.floatBall = createWindow('floatBall');
  }
});

// ============================================
// IPC 事件处理
// ============================================

// 将消息广播到所有已存在的窗口
const broadcastToAll = (channel, data) => {
  Object.values(windows)
    .filter(win => win && !win.isDestroyed())
    .forEach(win => {
      win.webContents.send(channel, data)
    })
}

// 显示待办窗口
ipcMain.on("showTodo", () => {
  if (windows.todo) {
    windows.todo.show();
    return;
  }
  windows.todo = createWindow('todo');
  windows.todo.on("close", () => {
    windows.todo = null;
  });
});

// 显示随笔窗口
ipcMain.on("showEssay", () => {
  if (windows.essay) {
    windows.essay.show();
    return;
  }
  windows.essay = createWindow('essay');
  windows.essay.on("close", () => {
    windows.essay = null;
  });
});

// 显示配置窗口
ipcMain.on("showConfig", () => {
  if (windows.config) {
    windows.config.focus();
    return;
  }
  windows.config = createWindow('config', windows.floatBall);
  windows.config.on("close", () => {
    windows.config = null;
  });
});

// 移动悬浮球
ipcMain.on("ballWindowMove", (e, data) => {
  if (windows.floatBall) {
    windows.floatBall.setBounds({
      x: data.x,
      y: data.y,
      width: CONFIG.floatBall.width,
      height: CONFIG.floatBall.height,
    });
  }
});

// 打开右键菜单
ipcMain.on("openMenu", () => {
  const contextMenu = createContextMenu();
  contextMenu.popup({});
});

// 更新配置
ipcMain.on("updateConfig", (_, config) => {
  if (windows.floatBall) {
    windows.floatBall.webContents.send("config-updated", config);
  }
});

// 关闭配置窗口
ipcMain.on('closeConfig', () => {
  if (windows.config) {
    windows.config.close();
    windows.config = null;
  }
});

// 转发待办统计更新
ipcMain.on('stats-updated', (_event, stats) => {
  // 通知所有窗口
  broadcastToAll('stats-updated', stats);
});

// 转发待办提醒事件
ipcMain.on('todo-reminder', (_event, data) => {
  // 通知所有窗口
  broadcastToAll('todo-reminder', data);
});

// 待办数据更新事件
ipcMain.on('todo-updated', (_event, data) => {
  // 通知所有窗口
  broadcastToAll('todo-updated', data);
});

// 通用系统通知事件
ipcMain.on('show-notification', (_event, data) => {
  if (Notification.isSupported() && data) {
    const notification = new Notification({
      title: data.title || 'HiJot',
      body: data.content || '',
      icon: CONFIG.iconPath,
      silent: false
    });
    
    // 点击通知时打开待办窗口
    notification.on('click', () => {
      if (windows.todo) {
        windows.todo.focus();
      } else {
        windows.todo = createWindow('todo');
        windows.todo.on('close', () => {
          windows.todo = null;
        });
      }
    });
    
    notification.show();
  }
});

// ============================================
// 进程清理
// ============================================
app.on('before-quit', () => backend?.stop());
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => app.quit());
}
