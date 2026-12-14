const select = selector => document.querySelector(selector)
const form = select('form')
const file = select('[type=file]')
const preview = select('#preview')
const list = select('#list')
const {titleText, amount} = form.elements
let editing = null
let pending = ''

function updateCount() {
  select('#count').textContent = list.childElementCount + '件'
  select('#empty').hidden = !!list.childElementCount
}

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
  const item = product(titleText.value, amount.value)
  if (!item) return alert('商品名と、円単位の有効な整数を入力してください。')
  if (!preview.complete || !preview.naturalWidth) return alert('画像を読み込めません。画像を確認してください。')
  const card = editing || select('template').content.firstElementChild.cloneNode(true)
  const image = card.querySelector('img')
  if (pending) {
    if (editing) URL.revokeObjectURL(image.src)
    image.src = pending
    pending = ''
  }
  const value = amount.value
  card.querySelector('b').textContent = item.name
  card.querySelector('strong').textContent = item.price
  const [edit, remove] = card.querySelectorAll('button')
  edit.onclick = () => {
    form.reset()
    editing = card
    file.required = false
    showImage(image.src)
    titleText.value = item.name
    amount.value = value
    select('#heading').textContent = '商品を編集'
    select('[type=submit]').textContent = '変更を保存'
    select('[type=reset]').hidden = false
    titleText.focus()
  }
  remove.onclick = () => {
    if (!confirm(item.name + ' を買取表から削除しますか？')) return
    if (editing === card) form.reset()
    URL.revokeObjectURL(image.src)
    card.remove()
    updateCount()
  }
  if (!editing) list.append(card)
  form.reset()
  updateCount()
}
