const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const yaml = require('js-yaml');
const { hasPublisher } = require('../updates');
const { version } = require('../package.json');

const dist = path.resolve(__dirname, '../dist-electron');
const resources = path.join(dist, 'win-unpacked/resources');
const config = yaml.load(fs.readFileSync(path.join(resources, 'app-update.yml'), 'utf8'));
assert.equal(config.provider, 'github');
assert.equal(config.owner, 'matinalab');
assert.equal(config.repo, 'HiJot');
const publisher = process.argv[2];
assert.equal(hasPublisher(resources), Boolean(publisher), '签名模式与本地发布者配置不一致');
if (publisher) assert.ok([config.publisherName].flat().includes(publisher), '更新发布者与签名证书不一致');

const latest = yaml.load(fs.readFileSync(path.join(dist, 'latest.yml'), 'utf8'));
const name = 'HiJot.Setup.' + version + '.exe';
assert.equal(latest.version, version);
assert.equal(latest.files[0].url, name);
assert.equal(latest.files[0].size, fs.statSync(path.join(dist, name)).size);
assert.ok(latest.files[0].sha512);
assert.ok(fs.statSync(path.join(dist, name + '.blockmap')).size > 0);
console.log('已确认更新源、发布者配置、版本和安装包信息：', name);
