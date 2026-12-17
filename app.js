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
select('#brand').oninput = select('#banner').oninput = () => { render(); changed() }
render()

function showImage(url) {
  preview.hidden = !url
  if (url) preview.src = url
  else preview.removeAttribute('src')
}

file.onchange = () => {
  const image = file.files[0]
  if (!image) return
  const reader = reading = new FileReader()
  statusMessage('画像を読み込み中…')
  reader.onload = () => {
    if (reader !== reading) return
    reading = null
    pending = reader.result
    file.required = false
    showImage(pending)
    changed()
  }
  reader.onerror = () => {
    if (reader !== reading) return
    reading = null
    file.value = ''
    changed()
    alert('画像を読み込めませんでした。')
  }
  reader.readAsDataURL(image)
}
function resetEditor() {
  reading = null
  pending = ''
  editing = null
  file.required = true
  showImage('')
  select('#heading').textContent = '商品を追加'
  select('[type=submit]').textContent = '買取表に追加'
  select('[type=reset]').hidden = true
}
form.onreset = resetEditor
select('[type=reset]').onclick = e => {
  e.preventDefault()
  form.reset()
  changed()
}
form.oninput = e => { if (e.target !== file) changed() }

form.onsubmit = event => {
  event.preventDefault()
  if (reading) return alert('画像の読み込みをお待ちください。')
  const version = edition.value.trim()
  const value = amount.value, extra = english.value
  if (!product.lines(titleText.value,version,value,extra)) return alert('商品名と、円単位の有効な整数を入力してください。')
  if (!preview.complete || !preview.naturalWidth) return alert('画像を読み込めません。画像を確認してください。')
  const item = {name:titleText.value.trim(),version,value,extra,url:pending || editing.item.url}
  const index = editing ? cards.indexOf(editing) : cards.length
  current().cards[index] = item
  cards[index] = makeCard(item)
  form.reset()
  render()
  changed()
}

function editCard(card) {
  form.reset()
  editing = card
  const {name,version,value,extra,url} = card.item
  file.required = false
  showImage(url)
  titleText.value = name
  amount.value = value
  edition.value = version
  english.value = extra
  select('#heading').textContent = '商品を編集'
  select('[type=submit]').textContent = '変更を保存'
  select('[type=reset]').hidden = false
}

function makeCard(item) {
  const {name,version,value,extra,url} = item
  const lines = product.lines(name,version,value,extra)
  const card = select('#card').content.firstElementChild.cloneNode(true)
  card.item = item
  const image = card.querySelector('img')
  image.src = url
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
    editCard(card)
    titleText.focus()
    changed()
  }
  remove.onclick = () => {
    if (!confirm(item.name + ' を買取表から削除しますか？')) return
    if (editing === card) form.reset()
    const index = cards.indexOf(card)
    current().removed.push({index,item})
    current().cards.splice(index,1)
    cards.splice(index,1)
    undo.disabled = false
    render()
    changed()
  }
  return card
}

const dialog = select('#catalog')
const query = select('#query')
const results = select('#results')
const catalog = window.cardCatalog || []
const more = select('#more')
const autoSave = Boolean(window.autoSave)
select('#saveMode').textContent = autoSave
  ? '自動保存オン ｜ 公式から読み込んだ候補画像を「公式画像」に保存します。'
  : '公式画像の自動保存オフ ｜ 画像を自動保存するには Event-Buylist.cmd から開いてください。'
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
  reading = null
  pending = url
  file.value = ''
  file.required = false
  showImage(url)
  titleText.value = row.name
  edition.value = row.version
  dialog.close()
  changed()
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

const brand = select('#brand'), banner = select('#banner')
const sheets = select('#sheets'), saved = select('#saved'), undo = select('#undo')
const fields = [titleText, edition, amount, english]
const blank = name => ({name, brand:brand.defaultValue, banner:banner.defaultValue,
  cards:[], removed:[], draft:{values:[], url:'', index:-1}})
let state, revision, dirty = false, writing = false, reading = null
const current = () => state.lists[state.active]

async function exchange(request) {
  if (location.protocol === 'file:') return browserStore(request)
  const response = await fetch('/state', {method:'POST', headers:{'Content-Type':'application/json'},
    body:JSON.stringify(request)})
  if (response.status === 409) throw Error('別の画面で更新されました。未保存の内容を控えてから開き直してください。')
  if (!response.ok) throw Error('保存先と通信できません。起動画面と空き容量を確認してください。')
  return response.json()
}

function browserStore(request) {
  return new Promise((resolve,reject) => {
    const open = indexedDB.open('event-buylist',1)
    open.onupgradeneeded = () => open.result.createObjectStore('editor')
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const db = open.result
      const tx = db.transaction('editor','readwrite')
      const store = tx.objectStore('editor')
      const get = store.get('state')
      let result
      get.onsuccess = () => {
        result = get.result || [0,null]
        if (!request.state) return
        if (request.revision !== result[0]) return tx.abort()
        result = [result[0]+1, request.state]
        store.put(result,'state')
      }
      tx.onabort = () => reject(Error('別画面での変更または保存容量を確認してください。'))
      tx.oncomplete = () => resolve(result)
      db.close()
    }
  })
}

function statusMessage(message,error=false) {
  saved.textContent = message
  saved.classList.toggle('error',error)
}
function changed() {
  const sheet = current()
  sheet.brand = brand.value
  sheet.banner = banner.value
  sheet.draft = {values:fields.map(f=>f.value),url:pending,index:cards.indexOf(editing)}
  dirty = true
  statusMessage('保存中…')
  flush()
}
async function flush() {
  if (writing || reading) return
  writing = true
  try {
    while (dirty && !reading) {
      dirty = false
      const result = await exchange({revision,state})
      revision = result[0]
    }
    if (!reading) statusMessage(location.protocol === 'file:' ? '保存済み（ブラウザ内）' : '保存済み（このPC）')
  } catch (error) {
    dirty = true
    statusMessage('未保存　' + error.message + '　ここを押して再試行',true)
  } finally { writing = false }
}
saved.onclick = () => { if (dirty) flush() }
window.addEventListener('beforeunload', e=>{
  if (dirty || writing || reading) { e.preventDefault(); e.returnValue = true }
})

function loadSheet() {
  form.reset()
  const sheet = current()
  sheets.replaceChildren(...state.lists.map((s,i)=>new Option(s.name,i)))
  sheets.selectedIndex = state.active
  brand.value = sheet.brand
  banner.value = sheet.banner
  cards.splice(0,cards.length,...sheet.cards.map(makeCard))
  undo.disabled = !sheet.removed.length
  render()
  const {values,url,index} = sheet.draft
  if (cards[index]) editCard(cards[index])
  fields.forEach((field,i)=>field.value=values[i] || '')
  if (url) { pending=url; file.required=false; showImage(url) }
}
sheets.onchange = () => {
  state.active = sheets.selectedIndex
  loadSheet()
  changed()
}
for (const action of ['create','rename','copy']) {
  select('#'+action).onclick = () => {
    const name = prompt('買取表の名前',action==='rename' ? current().name : '')?.trim()
    if (!name || (action==='rename' && name===current().name)) return
    if (state.lists.some(s=>s.name===name)) return alert('同じ名前の買取表があります。')
    if (action==='rename') current().name=name
    else {
      const sheet = action==='copy' ? structuredClone(current()) : blank(name)
      sheet.name=name
      if (action==='copy') sheet.removed=[]
      state.active = state.lists.push(sheet)-1
    }
    loadSheet()
    changed()
  }
}
undo.onclick = () => {
  const sheet=current()
  const last=sheet.removed.pop()
  if (!last) return
  sheet.cards.splice(last.index,0,last.item)
  cards.splice(last.index,0,makeCard(last.item))
  undo.disabled = !sheet.removed.length
  render()
  changed()
}

async function startEditor() {
  try {
    const result = await exchange({})
    revision = result[0]
    state = result[1] || {active:0,lists:[blank('買取表 1')]}
    loadSheet()
    select('main').inert=false
    statusMessage(location.protocol==='file:' ? 'ブラウザ内に自動保存' : 'このPCに自動保存')
  } catch (error) {
    statusMessage('読み込み失敗。起動画面を確認してください。' + error.message,true)
  }
}
startEditor()

let editorTitle
window.addEventListener('beforeprint', () => {
  editorTitle ??= document.title
  document.title = banner.value.trim() || brand.value.trim() || '買取表'
})
window.addEventListener('afterprint', () => {
  if (editorTitle !== undefined) document.title = editorTitle
  editorTitle = undefined
})
