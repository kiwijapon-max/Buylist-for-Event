const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')

test('画面上部とブラウザのタブにREADMEと同じ版番号を表示', () => {
  const html = fs.readFileSync(__dirname + '/index.html', 'utf8')
  const readme = fs.readFileSync(__dirname + '/README.md', 'utf8')
  const version = readme.match(/^# Event Buylist (v\d+\.\d+\.\d+)/)?.[1]
  assert.ok(version)
  for (const tag of ['title', 'header']) {
    assert.ok(html.split('<' + tag + '>')[1].split('</' + tag + '>')[0].includes(version))
  }
})
