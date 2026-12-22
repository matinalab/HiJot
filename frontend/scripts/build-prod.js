const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const backend = path.resolve(__dirname, '../../backend');
const stage = path.join(backend, 'prod_build');
fs.mkdirSync(stage, { recursive: true });
for (const file of ['package.json', 'package-lock.json']) {
  fs.copyFileSync(path.join(backend, file), path.join(stage, file));
}

// 使用安装 better-sqlite3 的同一份 Node，避免原生模块 ABI 不匹配。
execFileSync(process.execPath, [process.env.npm_execpath, 'ci', '--omit=dev', '--no-audit'], {
  cwd: stage, stdio: 'inherit',
});
const runtime = path.join(stage, 'runtime');
fs.mkdirSync(runtime, { recursive: true });
fs.copyFileSync(process.execPath, path.join(runtime, path.basename(process.execPath)));
const bin = path.dirname(process.execPath);
const license = [path.join(bin, 'LICENSE'), path.join(bin, '../LICENSE')].find(fs.existsSync);
if (!license) throw new Error('请使用包含 LICENSE 的 Node.js 官方发行包');
fs.copyFileSync(license, path.join(runtime, 'LICENSE'));
