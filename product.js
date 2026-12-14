function product(name, value) {
  name = name.trim()
  if (!name || !/^[0-9]+$/.test(value) || !Number.isSafeInteger(Number(value))) return null
  return {name, price: Number(value).toLocaleString('ja-JP') + '円'}
}
if (typeof module !== 'undefined') module.exports = product

product.lines = function(name, edition, amount, english) {
  const first = product(name, amount)
  const second = english && product(name, english)
  if (!first || (english && !second)) return null
  const yen = item => '¥' + item.price.slice(0, -1)
  return [edition.trim(), second ? '日 ' + yen(first) : yen(first),
    second && '英 ' + yen(second)].filter(Boolean)
}
