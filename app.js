const select = selector => document.querySelector(selector)
const form = select('form')
const file = select('[type=file]')
const preview = select('#preview')
const list = select('#list')
const {titleText, amount, edition, english} = form.elements
let editing = null
let pending = ''

const cards = []
function render() {
  list.replaceChildren()
  select('#count').textContent = cards.length + '件'
  for (let start = 0; start < Math.max(cards.length, 1); start += 20) {
    const page = select('#page').content.firstElementChild.cloneNode(true)
    page.querySelector('.brand').textContent = select('#brand').value || '　'
    const banner = page.querySelector('.banner')
    banner.textContent = select('#banner').value || '　'
    banner.style.fontSize = Math.min(6.8, 64 / banner.textContent.length) + 'cqw'
    const grid = page.querySelector('.grid')
    for (let i = start; i < start + 20; i++) {
      const slot = cards[i] || document.createElement('div')
      if (!cards[i]) slot.className = 'slot'
      grid.append(slot)
    }
    list.append(page)
  }
}
select('#brand').oninput = select('#banner').oninput = render
render()

function showImage(url) {
  preview.hidden = !url
  if (url) preview.src = url
  else preview.removeAttribute('src')
}

file.onchange = () => {
  if (pending.startsWith('blob:')) URL.revokeObjectURL(pending)
  pending = file.files.length ? URL.createObjectURL(file.files[0]) : ''
  file.required = !pending && !editing
  showImage(pending || editing?.querySelector('img').src)
}

form.onreset = () => {
  if (pending.startsWith('blob:')) URL.revokeObjectURL(pending)
  pending = ''
  editing = null
  file.required = true
  showImage('')
  select('#heading').textContent = '商品を追加'
  select('[type=submit]').textContent = '買取表に追加'
  select('[type=reset]').hidden = true
}

form.onsubmit = event => {
  event.preventDefault()
  const version = edition.value.trim()
  const extra = english.value
  const lines = product.lines(titleText.value, version, amount.value, extra)
  const item = lines && product(titleText.value, amount.value)
  if (!item) return alert('商品名と、円単位の有効な整数を入力してください。')
  if (!preview.complete || !preview.naturalWidth) return alert('画像を読み込めません。画像を確認してください。')
  const card = editing || select('#card').content.firstElementChild.cloneNode(true)
  const image = card.querySelector('img')
  if (pending) {
    if (editing && image.src.startsWith('blob:')) URL.revokeObjectURL(image.src)
    image.src = pending
    pending = ''
  }
  const value = amount.value
  card.querySelector('b').textContent = item.name
  image.alt = item.name
  card.title = item.name
  card.querySelector('em').textContent = version
  const prices = card.querySelector('strong')
  if (version) lines.shift()
  prices.textContent = lines.join('\n')
  prices.style.fontSize = Math.min(3, 23 / Math.max(...lines.map(line => line.length))) + 'cqw'
  const [edit, remove] = card.querySelectorAll('button')
  edit.onclick = () => {
    form.reset()
    editing = card
    file.required = false
    showImage(image.src)
    titleText.value = item.name
    amount.value = value
    edition.value = version
    english.value = extra
    select('#heading').textContent = '商品を編集'
    select('[type=submit]').textContent = '変更を保存'
    select('[type=reset]').hidden = false
    titleText.focus()
  }
  remove.onclick = () => {
    if (!confirm(item.name + ' を買取表から削除しますか？')) return
    if (editing === card) form.reset()
    if (image.src.startsWith('blob:')) URL.revokeObjectURL(image.src)
    cards.splice(cards.indexOf(card), 1)
    render()
  }
  if (!editing) cards.push(card)
  form.reset()
  render()
}

const dialog = select('#catalog')
const query = select('#query')
const results = select('#results')
const catalog = window.cardCatalog || []
const more = select('#more')
const autoSave = Boolean(window.autoSave)
select('#saveMode').textContent = autoSave
  ? '自動保存オン ｜ 公式から読み込んだ候補画像を「公式画像」に保存します。'
  : '自動保存オフ ｜ 自動保存するには Event-Buylist.cmd から開いてください。'
let matches = []
let timer

select('#find').onclick = () => {
  dialog.showModal()
  query.focus()
  query.select()
  if (!query.value) updateSearch()
}
select('#closeSearch').onclick = () => dialog.close()

function choose(row, url) {
  if (pending.startsWith('blob:')) URL.revokeObjectURL(pending)
  pending = url
  file.value = ''
  file.required = false
  showImage(url)
  titleText.value = row.name
  edition.value = row.version
  dialog.close()
  amount.focus()
  amount.select()
}

function candidate(row) {
  const button = document.createElement('button')
  button.type = 'button'
  button.disabled = true
  const image = new Image()
  image.alt = row.name
  image.referrerPolicy = 'no-referrer'
  image.loading = 'lazy'
  const source = document.createElement('small')
  button.append(image, row.name + '\n' + row.id + ' ・ ' + row.version, source)
  const archive = '公式画像/' + encodeURIComponent(row.id) + '.webp'
  const urls = autoSave ? [...sources(row), row.direct].filter(Boolean)
    : [row.local, archive, row.remote].filter(Boolean)
  function loadNext() {
    const url = urls.shift()
    if (!url) {
      image.remove()
      source.textContent = '画像なし・名前と版だけ入力'
      button.onclick = () => {
        choose(row, '')
        file.required = true
        file.focus()
      }
      button.disabled = false
      return
    }
    source.textContent = '読み込み中…'
    image.onload = () => {
      if (url === row.local) source.textContent = 'PCの画像'
      else if (url === archive || (autoSave && url === row.remote)) {
        source.textContent = '公式画像・保存済み'
      } else {
        source.textContent = '公式画像・未保存'
      }
      button.disabled = false
      button.onclick = () => choose(row, url)
    }
    image.onerror = loadNext
    image.src = url
  }
  loadNext()
  return button
}

function showMore() {
  const start = results.childElementCount
  for (const row of matches.slice(start, start + 12)) results.append(candidate(row))
  more.hidden = results.childElementCount >= matches.length
  select('#status').textContent = !catalog.length ? '検索用データがありません。手動で画像を選べます。'
    : !query.value.trim() ? 'カード名かカード番号を入力してください。'
    : matches.length ? matches.length + '件中 ' + results.childElementCount + '件を表示'
    : '見つかりません。名前の一部や番号でお試しください。'
}

function updateSearch() {
  results.replaceChildren()
  matches = search(catalog, query.value)
  showMore()
}
query.oninput = () => {
  clearTimeout(timer)
  results.replaceChildren()
  more.hidden = true
  timer = setTimeout(updateSearch, 280)
}
more.onclick = showMore
