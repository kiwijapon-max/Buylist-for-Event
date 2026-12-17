const {test} = require('node:test')
const assert = require('node:assert/strict')
const {search, sources} = require('./search')
const rows = [
  {id:'JA_MST131-RF', name:'一万年の再結成', alias:'10,000 Year Reunion', remote:'https://example.com/rf'},
  {id:'JA_MST131', name:'一万年の再結成', alias:'10,000 Year Reunion', local:'file:///C:/MSTjp131.jpg', remote:'https://example.com/jp'}
]
test('和名・英名・全角番号・版で検索',()=>{
  for (const query of ['再結成','10000 year','ＭＳＴ １３１','mstjp131'])
    assert.equal(search(rows,query)[0].id,'JA_MST131')
  assert.equal(search(rows,'MST131 RF').length,1)
  assert.equal(search(rows,'  ').length,0)
})
test('ローカルを優先、見つからなければ公式',()=>{
  assert.deepEqual(sources(rows[1]),[rows[1].local,rows[1].remote])
  assert.deepEqual(sources(rows[0]),[rows[0].remote])
})

test('セット略号を英名の部分一致より優先', () => {
  const cards = [{id:'WTR006',name:'Rampage',local:'photo'}, {id:'JA_MPA001'}]
  assert.equal(search(cards,'mpa')[0].id, 'JA_MPA001')
})
