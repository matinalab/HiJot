const { fork } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const path = require('node:path');

// 父子进程通过 IPC 确认数据库和 HTTP 服务就绪，避免误连已占用的端口。
function launchBackend(resources, dbPath, onFailure) {
  const cwd = path.join(resources, 'backend');
  const token = randomUUID();
  const child = fork(path.join(cwd, 'dist/main.js'), [], {
    cwd,
    execPath: path.join(resources, 'node', process.platform === 'win32' ? 'node.exe' : 'node'),
    execArgv: [],
    windowsHide: true,
    env: { ...process.env, NODE_ENV: 'production', PORT: '0', DB_PATH: dbPath,
      CORS_ORIGIN: 'null', HIJOT_TOKEN: token },
  });
  let stopping = false;
  const ready = new Promise((resolve, reject) => {
    let started = false;
    const timer = setTimeout(() => reject(new Error('本地服务启动超时')), 30000);
    child.once('message', ({ port }) => {
      clearTimeout(timer);
      started = true;
      resolve({ url: 'http://127.0.0.1:' + port, token });
    });
    function fail(error) {
      clearTimeout(timer);
      if (!started) reject(error);
      else if (!stopping) onFailure(error);
    }
    child.once('error', fail);
    child.once('exit', (code, signal) => fail(new Error('本地服务退出：' + (signal || code))));
  });
  return {
    ready,
    stop() {
      stopping = true;
      if (child.connected) child.disconnect();
    },
  };
}

module.exports = { launchBackend };
