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
  if (pending) URL.revokeObjectURL(pending)
  pending = file.files.length ? URL.createObjectURL(file.files[0]) : ''
  showImage(pending || editing?.querySelector('img').src)
}

form.onreset = () => {
  if (pending) URL.revokeObjectURL(pending)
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
    if (editing) URL.revokeObjectURL(image.src)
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
    URL.revokeObjectURL(image.src)
    cards.splice(cards.indexOf(card), 1)
    render()
  }
  if (!editing) cards.push(card)
  form.reset()
  render()
}
