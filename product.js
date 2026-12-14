function product(name, value) {
  name = name.trim()
  if (!name || !/^[0-9]+$/.test(value) || !Number.isSafeInteger(Number(value))) return null
  return {name, price: Number(value).toLocaleString('ja-JP') + '円'}
}
if (typeof module !== 'undefined') module.exports = product
