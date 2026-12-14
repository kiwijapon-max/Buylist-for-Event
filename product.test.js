const test = require('node:test')
const assert = require('node:assert/strict')
const product = require('./product')
test('商品名の前後の空白を除き、円表示にする', () => {
  assert.deepEqual(product('  カード A ','12000'), {name:'カード A', price:'12,000円'})
  assert.equal(product('B','0').price, '0円')
})
test('空欄、負数、小数、指数、精度を失う金額を拒否する', () => {
  assert.equal(product('  ','100'), null)
  for (const value of ['', '-1','0.5','1e3','9007199254740992'])
    assert.equal(product('A',value), null)
})
