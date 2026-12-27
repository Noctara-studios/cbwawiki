(() => {
  const root = document.getElementById('ed')
  const form = document.getElementById('ed-form')
  const saved = JSON.parse(document.getElementById('ed-data').textContent)
  let next = 0

  const setValue = (field, value) => {
    if (field.tagName === 'SELECT' && value && ![...field.options].some(o => o.value === value)) {
      field.add(new Option(value, value))
    }
    field.value = value
  }

  const add = (template, parent, prefix, values = {}) => {
    const node = document.getElementById(template).content.firstElementChild.cloneNode(true)
    const key = `${prefix}[${next++}]`
    node.querySelectorAll('[data-name]').forEach(field => {
      field.name = `${key}[${field.dataset.name}]`
      if (values[field.dataset.name] !== undefined) setValue(field, values[field.dataset.name])
    })
    parent.append(node)
    const rows = node.querySelector('[data-rows]')
    if (rows) {
      const addRow = v => add('t-row', rows, `${key}[rows]`, v)
      node.querySelector('[data-row]').onclick = () => { addRow(); changed() }
      const old = Object.values(values.rows || {})
      old.length ? old.forEach(addRow) : addRow()
    }
  }

  const fill = (values, prefix) => Object.entries(values || {}).forEach(([name, value]) => {
    const field = form.elements[prefix ? `${prefix}[${name}]` : name]
    if (field && typeof value === 'string') setValue(field, value)
  })

  const blocks = document.getElementById('blocks')
  const infos = document.getElementById('infos')
  fill(saved)
  fill(saved.infobox, 'infobox')
  const oldBlocks = Object.values(saved.blocks || {})
  oldBlocks.length ? oldBlocks.forEach(v => add('t-block', blocks, 'blocks', v)) : add('t-block', blocks, 'blocks')
  Object.values(saved.infobox?.sections || {}).forEach(v => add('t-info', infos, 'infobox[sections]', v))

  const stage = document.getElementById('ed-stage')
  const status = document.getElementById('ed-status')
  let width = 1280, timer, latest = 0

  const fit = () => {
    if (!stage.clientWidth) return
    const scale = Math.min(1, stage.clientWidth / width)
    stage.querySelectorAll('iframe').forEach(frame => {
      frame.style.width = `${width}px`
      frame.style.height = `${stage.clientHeight / scale}px`
      frame.style.transform = `scale(${scale})`
      frame.style.left = `${Math.max(0, (stage.clientWidth - width * scale) / 2)}px`
    })
  }
  new ResizeObserver(fit).observe(stage)

  const guard = doc => {
    doc.addEventListener('click', e => {
      const link = e.target.closest('a[href]')
      if (!link) return
      e.preventDefault()
      const href = link.getAttribute('href')
      if (href.startsWith('#')) doc.getElementById(decodeURIComponent(href.slice(1)))?.scrollIntoView()
      else window.open(link.href, '_blank', 'noopener')
    })
    doc.addEventListener('submit', e => e.preventDefault())
  }

  const show = (html, id) => {
    const frame = document.createElement('iframe')
    frame.title = 'Article preview'
    frame.style.visibility = 'hidden'
    frame.onload = () => {
      if (id !== latest) return frame.remove()
      const old = [...stage.children].filter(f => f !== frame)
      const y = old.find(f => !f.style.visibility)?.contentWindow.scrollY || 0
      guard(frame.contentDocument)
      frame.contentWindow.scrollTo({ top: y, behavior: 'instant' })
      frame.style.visibility = ''
      old.forEach(f => f.remove())
      status.textContent = 'Up to date'
    }
    frame.srcdoc = html
    stage.append(frame)
    fit()
  }

  const refresh = async () => {
    const id = ++latest
    status.textContent = 'Updating…'
    try {
      const res = await fetch(root.dataset.preview, { method: 'POST', body: new URLSearchParams(new FormData(form)) })
      if (!res.ok) throw new Error(res.status)
      const html = await res.text()
      if (id === latest) show(html, id)
    } catch (e) {
      if (id === latest) status.textContent = 'Preview could not update. Your text is safe.'
    }
  }

  let unsaved = form.hasAttribute('data-unsaved')
  function changed () {
    unsaved = true
    clearTimeout(timer)
    timer = setTimeout(refresh, 600)
  }
  form.addEventListener('input', changed)
  form.addEventListener('change', changed)
  form.addEventListener('submit', () => { unsaved = false })
  window.addEventListener('beforeunload', e => { if (unsaved) e.preventDefault() })
  form.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.preventDefault()
  })
  document.getElementById('add-block').onclick = () => { add('t-block', blocks, 'blocks'); changed() }
  document.getElementById('add-info').onclick = () => { add('t-info', infos, 'infobox[sections]'); changed() }
  form.addEventListener('click', e => {
    if (!e.target.matches('[data-remove]')) return
    e.target.closest('[data-item]').remove()
    changed()
  })

  const press = (buttons, on) => buttons.forEach(b => b.setAttribute('aria-pressed', b === on))
  const sizes = root.querySelectorAll('[data-width]')
  sizes.forEach(b => b.onclick = () => { width = Number(b.dataset.width); press(sizes, b); fit() })
  const views = root.querySelectorAll('[data-view]')
  views.forEach(b => b.onclick = () => {
    root.querySelector('.ed-split').dataset.showing = b.dataset.view
    press(views, b)
  })

  refresh()
})()
