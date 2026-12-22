const fs = require('node:fs');
const path = require('node:path');
const yaml = require('js-yaml');

const releases = 'https://github.com/matinalab/HiJot/releases/latest';

// 发布者只能来自安装时写入的本地配置，不能由远程更新清单指定。
function hasPublisher(resources) {
  try {
    const config = yaml.load(fs.readFileSync(path.join(resources, 'app-update.yml'), 'utf8'));
    const names = [config.publisherName].flat();
    return names.length > 0 && names.every(name => typeof name === 'string' && name.trim());
  } catch {
    return false;
  }
}

function createUpdates({ updater, signed, version, dialog, openExternal, notify, refresh }) {
  updater.autoDownload = false;
  updater.autoInstallOnAppQuit = false;
  updater.allowPrerelease = false;
  updater.allowDowngrade = false;
  updater.disableWebInstaller = true;
  updater.on('error', error => console.warn('[HiJot] 更新失败:', error.message));

  let busy = '';
  let available;
  let downloaded;
  let stopped = false;
  let startup;
  let interval;

  function status(text) {
    busy = text;
    if (!stopped) refresh();
  }

  function ask(message, detail, buttons) {
    return dialog.showMessageBox({
      title: 'HiJot 更新', type: 'info', message, detail, buttons,
      defaultId: 0, cancelId: buttons.length - 1,
    }).then(({ response }) => !stopped && response === 0);
  }

  async function install() {
    const accepted = await ask('v' + downloaded + ' 已下载并通过校验',
      '更新会关闭所有窗口，请先保存正在编辑的内容。', ['重启并安装', '稍后']);
    if (accepted) updater.quitAndInstall();
  }

  async function check(manual = true) {
    if (busy || stopped) return;
    status('正在检查更新…');
    try {
      if (downloaded) {
        if (manual) await install();
        return;
      }
      const result = await updater.checkForUpdates();
      if (stopped || !result) return;
      if (!result.isUpdateAvailable) {
        available = null;
        if (manual) await ask('已是最新版本', 'HiJot v' + version, ['确定']);
        return;
      }

      const next = result.updateInfo.version;
      if (!/^\d+\.\d+\.\d+$/.test(next)) throw new Error('无效的正式版版本号');
      const changed = next !== available;
      available = next;
      if (!manual) {
        if (changed) notify(next, () => check());
        return;
      }

      const title = '发现新版本 v' + next;
      if (!signed) {
        if (await ask(title, '当前版本未签名。请在 GitHub Releases 下载安装包，退出 HiJot 后运行。',
          ['前往下载', '稍后'])) await openExternal(releases);
        return;
      }
      if (await ask(title, '当前版本 v' + version + '。下载后将验证发布者签名。', ['下载更新', '稍后'])) {
        status('正在下载更新…');
        await updater.downloadUpdate();
        downloaded = next;
        if (!stopped) await install();
      }
    } catch (error) {
      console.warn('[HiJot] 更新未完成:', error.message);
      if (manual && !stopped) {
        const failed = busy === '正在下载更新…';
        await ask(failed ? '下载或校验失败' : '无法检查更新',
          '请稍后重试。当前版本 v' + version + ' 可以继续使用。', ['确定']);
      }
    } finally {
      status('');
    }
  }

  return {
    start() {
      startup = setTimeout(() => check(false), 30000);
      interval = setInterval(() => check(false), 12 * 60 * 60 * 1000);
    },
    stop() {
      stopped = true;
      clearTimeout(startup);
      clearInterval(interval);
    },
    menuItem() {
      let label = '检查更新…（v' + version + '）';
      if (available) label = '查看新版本 v' + available;
      if (downloaded) label = '重启并安装 v' + downloaded;
      return { label: busy || label, enabled: !busy, click: () => check() };
    },
  };
}

module.exports = { createUpdates, hasPublisher };
