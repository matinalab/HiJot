const { test } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { createUpdates } = require('../updates');

function setup(t, signed = false) {
  const updater = Object.assign(new EventEmitter(), {
    checkForUpdates: t.mock.fn(async () => ({ isUpdateAvailable: true, updateInfo: { version: '1.2.0' } })),
    downloadUpdate: t.mock.fn(async () => {}),
    quitAndInstall: t.mock.fn(),
  });
  const showMessageBox = t.mock.fn(async () => ({ response: 0 }));
  const openExternal = t.mock.fn();
  const notify = t.mock.fn();
  const updates = createUpdates({
    updater, signed, version: '1.1.0', dialog: { showMessageBox }, openExternal, notify, refresh() {},
  });
  t.after(updates.stop);
  return { updates, updater, showMessageBox, openExternal, notify };
}

test('未签名版只打开官方发布页，确认后也不在应用内下载安装包', async t => {
  const { updates, updater, openExternal } = setup(t);
  assert.equal(updater.autoDownload, false);
  assert.equal(updater.autoInstallOnAppQuit, false);
  await updates.menuItem().click();
  assert.deepEqual(openExternal.mock.calls[0].arguments, ['https://github.com/matinalab/HiJot/releases/latest']);
  assert.equal(updater.downloadUpdate.mock.callCount(), 0);
  assert.equal(updater.quitAndInstall.mock.callCount(), 0);
});

test('后台检查同一版本只提醒一次，停止后不再访问网络', async t => {
  t.mock.timers.enable({ apis: ['setInterval', 'setTimeout'] });
  const { updates, updater, showMessageBox, notify } = setup(t);
  updates.start();
  t.mock.timers.tick(30000);
  await new Promise(setImmediate);
  t.mock.timers.tick(43200000);
  await new Promise(setImmediate);
  assert.equal(notify.mock.callCount(), 1);
  assert.equal(showMessageBox.mock.callCount(), 0);
  assert.match(updates.menuItem().label, /1\.2\.0/);
  updates.stop();
  t.mock.timers.tick(43200000);
  assert.equal(updater.checkForUpdates.mock.callCount(), 2);
});

test('手动检查防重入；当前版本给出明确反馈', async t => {
  const { updates, updater, showMessageBox } = setup(t);
  updater.checkForUpdates.mock.mockImplementation(async () => ({ isUpdateAvailable: false }));
  await Promise.all([updates.menuItem().click(), updates.menuItem().click()]);
  assert.equal(updater.checkForUpdates.mock.callCount(), 1);
  assert.equal(showMessageBox.mock.calls[0].arguments[0].message, '已是最新版本');
  assert.equal(updates.menuItem().enabled, true);
});

test('签名版下载或校验失败时不安装，并允许重试', async t => {
  const { updates, updater, showMessageBox } = setup(t, true);
  updater.downloadUpdate.mock.mockImplementation(async () => { throw new Error('测试校验失败'); });
  await updates.menuItem().click();
  assert.equal(updater.quitAndInstall.mock.callCount(), 0);
  assert.equal(showMessageBox.mock.calls[1].arguments[0].message, '下载或校验失败');
  assert.equal(updates.menuItem().enabled, true);
});

test('签名版选择稍后安装，下一次确认才会重启', async t => {
  const { updates, updater, showMessageBox } = setup(t, true);
  showMessageBox.mock.mockImplementationOnce(async () => ({ response: 1 }), 1);
  await updates.menuItem().click();
  assert.equal(updater.quitAndInstall.mock.callCount(), 0);
  assert.match(updates.menuItem().label, /重启并安装/);
  await updates.menuItem().click();
  assert.equal(updater.downloadUpdate.mock.callCount(), 1);
  assert.equal(updater.quitAndInstall.mock.callCount(), 1);
});

test('离线时后台静默，手动检查可以重试', async t => {
  t.mock.timers.enable({ apis: ['setInterval', 'setTimeout'] });
  const { updates, updater, notify, showMessageBox } = setup(t);
  updater.checkForUpdates.mock.mockImplementation(async () => { throw new Error('离线'); });
  updates.start();
  t.mock.timers.tick(30000);
  await new Promise(setImmediate);
  assert.equal(notify.mock.callCount(), 0);
  assert.equal(showMessageBox.mock.callCount(), 0);
  await updates.menuItem().click();
  assert.equal(showMessageBox.mock.calls[0].arguments[0].message, '无法检查更新');
  assert.equal(updates.menuItem().enabled, true);
});

test('用户选择稍后，不打开浏览器也不下载', async t => {
  const { updates, updater, openExternal, showMessageBox } = setup(t);
  showMessageBox.mock.mockImplementation(async () => ({ response: 1 }));
  await updates.menuItem().click();
  assert.equal(openExternal.mock.callCount(), 0);
  assert.equal(updater.downloadUpdate.mock.callCount(), 0);
  assert.match(updates.menuItem().label, /查看新版本/);
});
