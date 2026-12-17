function normalizeCard(value) {
  return value.normalize('NFKC').toLowerCase().replace(/[\s,、・'’_\-]/gu, '')
}

function search(rows, query) {
  const key = normalizeCard(query).replace(/^([a-z0-9]{3})(jp|en)(\d{3})/, (_,set,lang,n) =>
    (lang === 'jp' ? 'ja' : '') + set + n)
  if (!key) return []
  const matches = []
  for (const row of rows) {
    if (!row.tokens) {
      row.tokens = [row.id,row.code,row.name,row.alias,row.version].filter(Boolean).map(normalizeCard)
    }
    if (row.tokens.some(word => word.includes(key))) matches.push(row)
  }
  const setMatch = /^[a-z0-9]{3}$/.test(key) && new RegExp('^(?:ja|u|r)?' + key + '[0-9]{3}')
  const score = row => (setMatch && setMatch.test(row.tokens[0]) ? 8 : 0) +
    (row.tokens[0] === key ? 4 : 0) + (row.local ? 2 : 0) +
    (row.tokens.includes(key) ? 1 : 0)
  return matches.sort((a,b) => score(b) - score(a))
}

function sources(row) {
  return [row.local, row.remote].filter(Boolean)
}

if (typeof module !== 'undefined') module.exports = {search, sources}
