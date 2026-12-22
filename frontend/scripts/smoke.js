const { _electron: electron } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

async function run() {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'HiJot-test-'));
  const executablePath = path.resolve(__dirname, '../dist-electron/win-unpacked/HiJot.exe');
  let app;
  try {
    app = await electron.launch({ executablePath, args: ['--user-data-dir=' + profile], timeout: 45000 });
    app.context().setDefaultTimeout(15000);
    assert.equal(await app.evaluate(({ app }) => app.getPath('userData')), profile);
    const ball = await app.firstWindow();
    await ball.locator('.container').waitFor();
    await ball.locator('.container').dispatchEvent('mouseleave');
    assert.equal(await ball.evaluate(() => typeof window.require), 'undefined');
    async function open(channel) {
      const opened = app.waitForEvent('window', { timeout: 10000 });
      await ball.evaluate(name => window.electronAPI.send(name), channel);
      return opened;
    }

    const todo = await open('showTodo');
    await todo.locator('.add-btn').click();
    await todo.locator('textarea').fill('整理周会记录');
    await todo.locator('.confirm-btn').click();
    await ball.locator('.text', { hasText: '1' }).waitFor();
    await todo.locator('.todo-item .circle').click();
    await todo.locator('.finish-item').waitFor();

    if (process.env.HIJOT_SCREENSHOTS) {
      await todo.locator('.add-btn').click();
      await todo.locator('textarea').fill('把会议纪要发给小组');
      await todo.locator('.confirm-btn').click();
      await todo.locator('.todo-item:not(.finish-item)').waitFor();
      await todo.reload();
      await todo.locator('.finish-item').waitFor();
      await todo.screenshot({ path: path.join(process.env.HIJOT_SCREENSHOTS, 'todo.png') });
    }

    const essay = await open('showEssay');
    await essay.locator('.add-btn').click();
    await essay.locator('.title-input').fill('读书会');
    await essay.locator('.content-editor').fill('周五前确认下次见面时间');
    await essay.locator('.btn.primary').click();
    await essay.locator('.essay-content').waitFor();
    await essay.reload();
    await essay.locator('.essay-content', { hasText: '周五前确认下次见面时间' }).waitFor();
    if (process.env.HIJOT_SCREENSHOTS) await essay.screenshot({ path: path.join(process.env.HIJOT_SCREENSHOTS, 'essay.png') });
    assert.ok(fs.statSync(path.join(profile, 'hijot.db')).size > 0);
    console.log('安装版检查通过：悬浮球统计、完成待办、随笔保存与重新加载。');
  } finally {
    if (app) await app.close();
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
  }
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
