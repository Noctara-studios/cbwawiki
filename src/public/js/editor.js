//this file was made with the help of ai
//this is just the code for the editor part of the website
(() => {
  'use strict'

  const app = document.getElementById('editor-app')
  const initial = JSON.parse(document.getElementById('article-data').textContent)

  const state = {
    mode: app.dataset.mode,
    slug: app.dataset.slug,
    savedStatus: initial.status || 'draft',
    blocks: clone(initial.content && Array.isArray(initial.content.blocks) ? initial.content.blocks : []),
    infobox: initial.infobox ? clone(initial.infobox) : null,
    lastInfobox: null,
    dirty: false,
    saving: false,
    mediaTarget: null,
    toolbarTarget: null
  }

  const el = {
    title: document.getElementById('title-input'),
    subtitle: document.getElementById('subtitle-input'),
    hatnote: document.getElementById('hatnote-input'),
    categories: document.getElementById('categories-input'),
    status: document.getElementById('status-select'),
    saveStatus: document.getElementById('save-status'),
    saveBtn: document.getElementById('save-btn'),
    previewBtn: document.getElementById('preview-btn'),
    deleteBtn: document.getElementById('delete-btn'),
    viewLink: document.getElementById('view-link'),
    backLink: document.getElementById('back-link'),
    blockType: document.getElementById('block-type-select'),
    addBlockBtn: document.getElementById('add-block-btn'),
    blocks: document.getElementById('blocks'),
    infoboxToggle: document.getElementById('infobox-toggle'),
    infoboxBuilder: document.getElementById('infobox-builder'),
    toolbar: document.getElementById('toolbar'),
    mediaModal: document.getElementById('media-modal'),
    mediaGrid: document.getElementById('media-grid'),
    mediaFile: document.getElementById('media-file'),
    mediaUploadBtn: document.getElementById('media-upload-btn'),
    mediaUploadStatus: document.getElementById('media-upload-status'),
    previewModal: document.getElementById('preview-modal'),
    previewFrame: document.getElementById('preview-frame'),
    toast: document.getElementById('toast')
  }

  const SAMPLE_MEDIA = [
    { id: 'sample-1', url: '/uploads/demo/demo-1.svg', filename: 'Demo image 1', alt: 'Demo image one' },
    { id: 'sample-2', url: '/uploads/demo/demo-2.svg', filename: 'Demo image 2', alt: 'Demo image two' },
    { id: 'sample-3', url: '/uploads/demo/demo-3.svg', filename: 'Demo image 3', alt: 'Demo image three' },
    { id: 'sample-4', url: '/uploads/demo/demo-4.svg', filename: 'Demo image 4', alt: 'Demo image four' },
    { id: 'sample-5', url: '/uploads/demo/demo-5.svg', filename: 'Demo image 5', alt: 'Demo image five' },
    { id: 'sample-6', url: '/uploads/demo/demo-6.svg', filename: 'Demo image 6', alt: 'Demo image six' }
  ]

  const BLOCK_LABELS = {
    paragraph: 'Paragraph',
    callout: 'Callout (important)',
    heading: 'Heading',
    list: 'List',
    quote: 'Quote',
    image: 'Image',
    gallery: 'Gallery',
    columns: 'Columns',
    table: 'Table',
    divider: 'Divider'
  }

  const MAX_TABLE_COLUMNS = 12

  const SECTION_LABELS = {
    rows: 'Rows',
    columns: 'Columns',
    heading: 'Heading'
  }

  let toastTimer = null

  function clone(value) {
    return JSON.parse(JSON.stringify(value))
  }

  function uid(prefix) {
    const random = window.crypto && window.crypto.randomUUID
      ? window.crypto.randomUUID()
      : Math.random().toString(36).slice(2) + Date.now().toString(36)
    return `${prefix}-${random}`
  }

  function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, (character) => {
      return {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
      }[character]
    })
  }

  function selected(value, current) {
    return String(value) === String(current) ? 'selected' : ''
  }

  function option(value, label, current) {
    return `<option value="${value}" ${selected(value, current)}>${label}</option>`
  }

  function referencesField(block) {
    const refs = Array.isArray(block.refferences)
      ? block.refferences.join('\n')
      : (block.refferences || '')

    return `
      <label class="ed-field ed-refs-field">
        <span>References (one per line, optional)</span>
        <textarea class="ed-input ed-textarea" data-field="refferences" rows="2" placeholder="https://example.com/source">${esc(refs)}</textarea>
      </label>
    `
  }

  function emptyTableCell() {
    return { html: '', colspan: 1, align: 'left' }
  }

  function fitTableRow(row, columns) {
    const source = Array.isArray(row) ? row : (row && Array.isArray(row.cells) ? row.cells : [])
    const cells = []
    let remaining = columns

    source.forEach((cell) => {
      if (remaining <= 0) return
      const colspan = Math.max(1, Math.min(Number(cell.colspan) || 1, remaining))
      cells.push({
        html: String(cell.html || ''),
        colspan,
        align: ['left', 'center', 'right'].includes(cell.align) ? cell.align : 'left'
      })
      remaining -= colspan
    })

    while (remaining > 0) {
      cells.push(emptyTableCell())
      remaining -= 1
    }

    return cells
  }

  function ensureTableShape(block) {
    block.headers = Array.isArray(block.headers)
      ? block.headers.slice(0, MAX_TABLE_COLUMNS).map((header) => String(header ?? ''))
      : []

    if (!block.headers.length) block.headers = ['', '', '']
    if (block.headerRow === undefined) block.headerRow = true
    block.rowHeader = Boolean(block.rowHeader)
    block.caption = String(block.caption ?? '')
    block.rows = (Array.isArray(block.rows) ? block.rows : [])
      .map((row) => fitTableRow(row, block.headers.length))

    if (!block.rows.length) {
      block.rows.push(fitTableRow([], block.headers.length))
    }
  }

  function tableCellAt(block, rowIndex, cellIndex) {
    const row = block.rows && block.rows[rowIndex]
    return row ? row[cellIndex] || null : null
  }

  function setTableColspan(block, rowIndex, cellIndex, nextColspan) {
    const row = block.rows[rowIndex]
    const cell = row ? row[cellIndex] : null
    if (!cell) return true

    const target = Math.min(Math.max(1, Math.floor(Number(nextColspan) || 1)), block.headers.length)

    if (target <= cell.colspan) {
      cell.colspan = target
      block.rows[rowIndex] = fitTableRow(row, block.headers.length)
      return true
    }

    let extra = target - cell.colspan
    let cursor = cellIndex + 1
    let removesContent = false

    while (extra > 0 && cursor < row.length) {
      const next = row[cursor]

      if (next.colspan > extra) {
        extra = 0
      } else {
        if (String(next.html || '').trim()) removesContent = true
        extra -= next.colspan
        cursor += 1
      }
    }

    if (removesContent && !window.confirm('Merging this cell will remove cell content to its right. Continue?')) {
      return false
    }

    extra = target - cell.colspan
    cursor = cellIndex + 1

    while (extra > 0 && cursor < row.length) {
      const next = row[cursor]

      if (next.colspan > extra) {
        next.colspan -= extra
        extra = 0
      } else {
        extra -= next.colspan
        row.splice(cursor, 1)
      }
    }

    cell.colspan = target - extra
    block.rows[rowIndex] = fitTableRow(row, block.headers.length)
    return true
  }

  function setSaveStatus(message, className = '') {
    el.saveStatus.textContent = message
    el.saveStatus.className = `ed-save-status${className ? ` ${className}` : ''}`
  }

  function markDirty() {
    state.dirty = true
    if (!state.saving) setSaveStatus('Unsaved changes', 'is-dirty')
  }

  function toast(message, type = '') {
    el.toast.textContent = message
    el.toast.className = `ed-toast${type ? ` is-${type}` : ''}`
    el.toast.hidden = false
    window.clearTimeout(toastTimer)
    toastTimer = window.setTimeout(() => {
      el.toast.hidden = true
    }, 3500)
  }

  function showModal(id) {
    const modal = document.getElementById(id)
    if (modal) modal.hidden = false
  }

  function hideModal(id) {
    const modal = document.getElementById(id)
    if (modal) modal.hidden = true
    if (id === 'media-modal') state.mediaTarget = null
  }

  async function api(url, options = {}) {
    const response = await fetch(url, options)
    const text = await response.text()
    let data = {}

    try {
      data = text ? JSON.parse(text) : {}
    } catch {
      data = {}
    }

    if (!response.ok) {
      throw new Error(data.error || `Request failed (${response.status})`)
    }

    return data
  }

  function ensureClientIds() {
    state.blocks.forEach((block) => {
      if (!block.id) block.id = uid('blk')

      if (block.type === 'gallery') {
        block.items = Array.isArray(block.items) ? block.items : []
        block.items.forEach((image) => {
          if (!image.id) image.id = uid('img')
        })
      }

      if (block.type === 'columns') {
        block.items = Array.isArray(block.items) ? block.items : []
        block.items.forEach((column) => {
          if (!column.id) column.id = uid('col')
        })
      }

      if (block.type === 'table') {
        ensureTableShape(block)
      }
    })

    if (!state.infobox) return

    state.infobox.images = Array.isArray(state.infobox.images) ? state.infobox.images : []
    state.infobox.images.forEach((image) => {
      if (!image.id) image.id = uid('img')
    })

    state.infobox.sections = Array.isArray(state.infobox.sections) ? state.infobox.sections : []
    state.infobox.sections.forEach((section) => {
      if (!section.id) section.id = uid('sec')

      if (section.type === 'columns') {
        section.columns = Array.isArray(section.columns) ? section.columns : []
        section.columns.forEach((column) => {
          if (!column.id) column.id = uid('icol')
          column.groups = Array.isArray(column.groups) ? column.groups : []

          column.groups.forEach((group) => {
            if (!group.id) group.id = uid('grp')
            group.items = Array.isArray(group.items) ? group.items : []
            ensureItemIds(group.items)
          })
        })
      }
    })
  }

  function ensureItemIds(items) {
    items.forEach((item) => {
      if (!item.id) item.id = uid('item')
      item.children = Array.isArray(item.children) ? item.children : []
      ensureItemIds(item.children)
    })
  }

  function syncViewLink() {
    const canView = Boolean(state.slug) && state.savedStatus === 'published'
    el.viewLink.hidden = !canView

    if (canView) {
      el.viewLink.href = `/wiki/${state.slug}`
    }
  }

  function findBlock(id) {
    return state.blocks.find((block) => block.id === id) || null
  }

  function findSection(id) {
    if (!state.infobox) return null
    return (state.infobox.sections || []).find((section) => section.id === id) || null
  }

  function findColumn(sectionId, columnId) {
    const section = findSection(sectionId)
    if (!section || !section.columns) return null
    return section.columns.find((column) => column.id === columnId) || null
  }

  function findGroup(sectionId, columnId, groupId) {
    const column = findColumn(sectionId, columnId)
    if (!column || !column.groups) return null
    return column.groups.find((group) => group.id === groupId) || null
  }

  function walkItems(items, callback) {
    (items || []).forEach((item) => {
      callback(item, items)
      walkItems(item.children, callback)
    })
  }

  function findItemContext(itemId) {
    if (!state.infobox) return null

    let context = null

    ;(state.infobox.sections || []).forEach((section) => {
      (section.columns || []).forEach((column) => {
        (column.groups || []).forEach((group) => {
          walkItems(group.items, (item, parentItems) => {
            if (item.id === itemId) {
              context = { item, parentItems, group, column, section }
            }
          })
        })
      })
    })

    return context
  }

  function blockControls(index) {
    return `
      <button type="button" class="ed-icon-btn" data-action="move-up" ${index === 0 ? 'disabled' : ''} title="Move up">↑</button>
      <button type="button" class="ed-icon-btn" data-action="move-down" ${index === state.blocks.length - 1 ? 'disabled' : ''} title="Move down">↓</button>
      <button type="button" class="ed-icon-btn" data-action="duplicate" title="Duplicate">⧉</button>
      <button type="button" class="ed-icon-btn ed-icon-btn-danger" data-action="delete" title="Delete">×</button>
    `
  }

  function blockShell(block, index, body) {
    return `
      <div class="ed-block" data-block-id="${esc(block.id)}" data-block-type="${esc(block.type)}">
        <div class="ed-block-head">
          <span class="ed-block-label">${esc(BLOCK_LABELS[block.type] || block.type)}</span>
          <div class="ed-block-controls">${blockControls(index)}</div>
        </div>
        <div class="ed-block-body">${body}</div>
      </div>
    `
  }

  function blockTemplate(block, index) {
    if (block.type === 'paragraph') {
      return blockShell(block, index, `
        <div class="ed-rich" contenteditable="true" data-field="html" data-placeholder="Write a paragraph...">${block.html || ''}</div>
        ${referencesField(block)}
      `)
    }

    if (block.type === 'callout') {
      return blockShell(block, index, `
        <div class="ed-subrow">
          <input class="ed-input" type="text" data-field="title" value="${esc(block.title || '')}" placeholder="Callout heading (optional)">
        </div>
        <div class="ed-rich" contenteditable="true" data-field="html" data-placeholder="Important information...">${block.html || ''}</div>
        ${referencesField(block)}
      `)
    }

    if (block.type === 'heading') {
      return blockShell(block, index, `
        <div class="ed-subrow">
          <input class="ed-input" type="text" data-field="text" value="${esc(block.text || '')}" placeholder="Section title">
          <select class="ed-select" data-field="level">
            ${option(2, 'Heading 2', block.level)}
            ${option(3, 'Heading 3', block.level)}
            ${option(4, 'Heading 4', block.level)}
          </select>
        </div>
      `)
    }

    if (block.type === 'list') {
      const items = Array.isArray(block.items) ? block.items : []

      return blockShell(block, index, `
        <div class="ed-list-items">
          ${items.map((item, itemIndex) => `
            <div class="ed-list-row">
              <div class="ed-rich" contenteditable="true" data-field="item" data-index="${itemIndex}" data-placeholder="List item">${item}</div>
              <button type="button" class="ed-icon-btn ed-icon-btn-danger" data-action="remove-list-item" data-index="${itemIndex}" title="Remove item">×</button>
            </div>
          `).join('')}
        </div>
        <div class="ed-inline-actions">
          <label class="ed-check">
            <input type="checkbox" data-field="ordered" ${block.ordered ? 'checked' : ''}>
            Numbered
          </label>
          <button type="button" class="ed-btn" data-action="add-list-item">Add item</button>
        </div>
      `)
    }

    if (block.type === 'quote') {
      return blockShell(block, index, `
        <div class="ed-rich" contenteditable="true" data-field="html" data-placeholder="Quote text...">${block.html || ''}</div>
        <div class="ed-subrow">
          <input class="ed-input" type="text" data-field="source" value="${esc(block.source || '')}" placeholder="Source (optional)">
        </div>
      `)
    }

    if (block.type === 'image') {
      const hasImage = Boolean(block.url)

      return blockShell(block, index, `
        <div class="ed-image-preview ${hasImage ? '' : 'is-empty'}">
          ${hasImage ? `<img src="${esc(block.url)}" alt="">` : ''}
          ${hasImage ? '<button type="button" class="ed-btn ed-btn-danger ed-image-clear" data-action="clear-image">Remove</button>' : ''}
        </div>
        <div class="ed-inline-actions">
          <button type="button" class="ed-btn" data-action="choose-image">${hasImage ? 'Replace image' : 'Choose image'}</button>
        </div>
        <div class="ed-subrow">
          <input class="ed-input" type="text" data-field="alt" value="${esc(block.alt || '')}" placeholder="Alt text">
          <input class="ed-input" type="text" data-field="caption" value="${esc(block.caption || '')}" placeholder="Caption">
        </div>
        <div class="ed-subrow">
          <select class="ed-select" data-field="align">
            ${option('left', 'Float left', block.align)}
            ${option('right', 'Float right', block.align)}
            ${option('center', 'Centered', block.align)}
            ${option('full', 'Full width', block.align)}
          </select>
          <select class="ed-select" data-field="size">
            ${option('thumb', 'Thumbnail', block.size)}
            ${option('medium', 'Medium', block.size)}
            ${option('full', 'Full size', block.size)}
          </select>
        </div>
      `)
    }

    if (block.type === 'gallery') {
      const items = Array.isArray(block.items) ? block.items : []

      return blockShell(block, index, `
        <div class="ed-inline-actions">
          <button type="button" class="ed-btn" data-action="add-gallery-image">Add image</button>
          <select class="ed-select" data-field="columns">
            ${option(2, '2 columns', block.columns)}
            ${option(3, '3 columns', block.columns)}
          </select>
        </div>
        ${items.length ? `
          <div class="ed-gallery-grid">
            ${items.map((image, imageIndex) => `
              <div class="ed-gallery-tile">
                <img src="${esc(image.url)}" alt="">
                <input class="ed-input" type="text" data-field="gallery-alt" data-index="${imageIndex}" value="${esc(image.alt || '')}" placeholder="Alt text">
                <input class="ed-input" type="text" data-field="gallery-caption" data-index="${imageIndex}" value="${esc(image.caption || '')}" placeholder="Caption">
                <div class="ed-gallery-tile-actions">
                  <button type="button" class="ed-btn ed-btn-danger" data-action="remove-gallery-image" data-index="${imageIndex}">Remove</button>
                </div>
              </div>
            `).join('')}
          </div>
        ` : '<div class="ed-empty">No gallery images yet.</div>'}
      `)
    }

    if (block.type === 'columns') {
      const items = Array.isArray(block.items) ? block.items : []

      return blockShell(block, index, `
        <div class="ed-inline-actions">
          <button type="button" class="ed-btn" data-action="add-column">Add column</button>
        </div>
        <div class="ed-columns-grid">
          ${items.map((column, columnIndex) => `
            <div class="ed-column-box">
              <input class="ed-input" type="text" data-field="column-title" data-index="${columnIndex}" value="${esc(column.title || '')}" placeholder="Column title">
              <div class="ed-rich" contenteditable="true" data-field="column-html" data-index="${columnIndex}" data-placeholder="Column text...">${column.html || ''}</div>
              <div class="ed-inline-actions">
                <button type="button" class="ed-btn ed-btn-danger" data-action="remove-column" data-index="${columnIndex}">Remove column</button>
              </div>
            </div>
          `).join('')}
        </div>
      `)
    }

    if (block.type === 'table') {
      ensureTableShape(block)
      const columns = block.headers.length

      return blockShell(block, index, `
        <div class="ed-table-settings">
          <label class="ed-field">
            <span>Caption</span>
            <input class="ed-input" type="text" data-field="caption" value="${esc(block.caption || '')}" placeholder="Optional table caption">
          </label>
          <div class="ed-table-toggles">
            <label class="ed-check">
              <input type="checkbox" data-field="header-row" ${block.headerRow ? 'checked' : ''}>
              Header row
            </label>
            <label class="ed-check">
              <input type="checkbox" data-field="row-header" ${block.rowHeader ? 'checked' : ''}>
              Row headers
            </label>
          </div>
        </div>

        <div class="ed-table-scroll">
          <table class="ed-table">
            <thead class="${block.headerRow ? '' : 'is-off'}">
              <tr>
                ${block.headers.map((header, headerIndex) => `
                  <th>
                    <input
                      class="ed-input ed-table-input"
                      type="text"
                      data-field="table-header"
                      data-index="${headerIndex}"
                      value="${esc(header)}"
                      placeholder="Column ${headerIndex + 1}"
                    >
                  </th>
                `).join('')}
              </tr>
            </thead>
            <tbody>
              ${block.rows.map((row, rowIndex) => `
                <tr>
                  ${row.map((cell, cellIndex) => `
                    <td colspan="${cell.colspan}" class="${block.rowHeader && cellIndex === 0 ? 'is-row-header' : ''}">
                      <div class="ed-table-cell">
                        <div
                          class="ed-rich ed-table-rich ed-table-rich--${esc(cell.align)}"
                          contenteditable="true"
                          data-field="table-cell"
                          data-row-index="${rowIndex}"
                          data-cell-index="${cellIndex}"
                          data-placeholder="Cell"
                        >${cell.html || ''}</div>
                        <div class="ed-table-cell-tools">
                          <button type="button" class="ed-btn ed-btn-sm" data-action="table-cell-image" data-row-index="${rowIndex}" data-cell-index="${cellIndex}">Img</button>
                          <label class="ed-table-tool" title="Cell alignment">
                            <span>Align</span>
                            <select class="ed-select ed-table-tool-select" data-field="table-cell-align" data-row-index="${rowIndex}" data-cell-index="${cellIndex}">
                              ${option('left', 'Left', cell.align)}
                              ${option('center', 'Center', cell.align)}
                              ${option('right', 'Right', cell.align)}
                            </select>
                          </label>
                          <label class="ed-table-tool" title="Columns this cell spans">
                            <span>Span</span>
                            <select class="ed-select ed-table-tool-select" data-field="table-cell-colspan" data-row-index="${rowIndex}" data-cell-index="${cellIndex}">
                              ${Array.from({ length: columns }, (_, span) => option(span + 1, String(span + 1), cell.colspan)).join('')}
                            </select>
                          </label>
                          <button type="button" class="ed-btn ed-btn-sm" data-action="table-cell-clear" data-row-index="${rowIndex}" data-cell-index="${cellIndex}">Clear</button>
                        </div>
                      </div>
                    </td>
                  `).join('')}
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>

        ${block.headerRow ? '' : '<p class="ed-table-note">Column labels are hidden on the published page while the header row is off.</p>'}

        <div class="ed-inline-actions">
          <button type="button" class="ed-btn" data-action="table-add-row">Add row</button>
          <button type="button" class="ed-btn" data-action="table-add-column" ${columns >= MAX_TABLE_COLUMNS ? 'disabled' : ''}>Add column</button>
          <button type="button" class="ed-btn ed-btn-danger" data-action="table-remove-row" ${block.rows.length <= 1 ? 'disabled' : ''}>Remove last row</button>
          <button type="button" class="ed-btn ed-btn-danger" data-action="table-remove-column" ${columns <= 1 ? 'disabled' : ''}>Remove last column</button>
        </div>

        <p class="ed-table-hint">Click a cell to edit it. Use Img for an image, Span to merge cells to the right, and the row/column controls to reshape the table.</p>
      `)
    }

    return blockShell(block, index, `
      <div style="border-top: 1px solid var(--ed-border-2); margin: 6px 0"></div>
    `)
  }

  function renderBlocks() {
    if (!state.blocks.length) {
      el.blocks.innerHTML = '<div class="ed-empty">No blocks yet. Add a paragraph or heading to begin.</div>'
      return
    }

    el.blocks.innerHTML = state.blocks.map((block, index) => blockTemplate(block, index)).join('')
  }

  function makeBlock(type) {
    const id = uid('blk')

    if (type === 'callout') {
      return { id, type, title: '', html: '', refferences: '' }
    }

    if (type === 'heading') {
      return { id, type, level: 2, text: 'New section', anchor: '' }
    }

    if (type === 'list') {
      return { id, type, ordered: false, items: [''] }
    }

    if (type === 'quote') {
      return { id, type, html: '', source: '' }
    }

    if (type === 'image') {
      return { id, type, url: '', alt: '', caption: '', align: 'right', size: 'thumb' }
    }

    if (type === 'gallery') {
      return { id, type, columns: 2, items: [] }
    }

    if (type === 'columns') {
      return {
        id,
        type,
        items: [
          { id: uid('col'), title: '', html: '' },
          { id: uid('col'), title: '', html: '' }
        ]
      }
    }

    if (type === 'table') {
      return {
        id,
        type,
        caption: '',
        headerRow: true,
        rowHeader: false,
        headers: ['', '', ''],
        rows: [fitTableRow([], 3)]
      }
    }

    if (type === 'divider') {
      return { id, type: 'divider' }
    }

    return { id, type: 'paragraph', html: '' }
  }

  function addBlock(type) {
    const block = makeBlock(type)
    state.blocks.push(block)
    renderBlocks()
    markDirty()

    if (type === 'image') {
      openMedia((media) => {
        block.url = media.url
        block.alt = media.alt || ''
        renderBlocks()
        markDirty()
      })
    }

    if (type === 'gallery') {
      openMedia((media) => {
        block.items.push({
          id: uid('img'),
          url: media.url,
          alt: media.alt || '',
          caption: ''
        })
        renderBlocks()
        markDirty()
      })
    }
  }

  function duplicateIds(block) {
    block.id = uid('blk')

    if (block.type === 'gallery') {
      (block.items || []).forEach((image) => {
        image.id = uid('img')
      })
    }

    if (block.type === 'columns') {
      (block.items || []).forEach((column) => {
        column.id = uid('col')
      })
    }
  }

  function onBlocksInput(event) {
    const fieldEl = event.target.closest('[data-field]')
    if (!fieldEl) return

    const blockEl = fieldEl.closest('.ed-block')
    if (!blockEl) return

    const block = findBlock(blockEl.dataset.blockId)
    if (!block) return

    const field = fieldEl.dataset.field
    const index = Number(fieldEl.dataset.index)
    const value = fieldEl.isContentEditable ? fieldEl.innerHTML : fieldEl.value

    if (field === 'html') {
      block.html = value
    } else if (field === 'title') {
      block.title = value
    } else if (field === 'refferences') {
      block.refferences = value
    } else if (field === 'text') {
      block.text = value
    } else if (field === 'source') {
      block.source = value
    } else if (field === 'item') {
      block.items[index] = value
    } else if (field === 'alt') {
      block.alt = value
    } else if (field === 'caption') {
      block.caption = value
    } else if (field === 'gallery-alt') {
      block.items[index].alt = value
    } else if (field === 'gallery-caption') {
      block.items[index].caption = value
    } else if (field === 'column-title') {
      block.items[index].title = value
    } else if (field === 'column-html') {
      block.items[index].html = value
    } else if (field === 'table-header') {
      block.headers[index] = value
    } else if (field === 'table-cell') {
      const cell = tableCellAt(block, Number(fieldEl.dataset.rowIndex), Number(fieldEl.dataset.cellIndex))
      if (!cell) return
      cell.html = value
    } else {
      return
    }

    markDirty()
  }

  function onBlocksChange(event) {
    const fieldEl = event.target.closest('[data-field]')
    if (!fieldEl) return

    const blockEl = fieldEl.closest('.ed-block')
    if (!blockEl) return

    const block = findBlock(blockEl.dataset.blockId)
    if (!block) return

    const field = fieldEl.dataset.field

    if (field === 'ordered') {
      block.ordered = fieldEl.checked
    } else if (field === 'level') {
      block.level = Number(fieldEl.value)
    } else if (field === 'align') {
      block.align = fieldEl.value
    } else if (field === 'size') {
      block.size = fieldEl.value
    } else if (field === 'columns') {
      block.columns = Number(fieldEl.value) >= 3 ? 3 : 2
    } else if (field === 'header-row') {
      block.headerRow = fieldEl.checked
      renderBlocks()
    } else if (field === 'row-header') {
      block.rowHeader = fieldEl.checked
      renderBlocks()
    } else if (field === 'table-cell-align') {
      const cell = tableCellAt(block, Number(fieldEl.dataset.rowIndex), Number(fieldEl.dataset.cellIndex))
      if (!cell) return
      cell.align = ['left', 'center', 'right'].includes(fieldEl.value) ? fieldEl.value : 'left'
      renderBlocks()
    } else if (field === 'table-cell-colspan') {
      const applied = setTableColspan(block, Number(fieldEl.dataset.rowIndex), Number(fieldEl.dataset.cellIndex), Number(fieldEl.value))
      renderBlocks()
      if (!applied) return
    } else {
      return
    }

    markDirty()
  }

  function onBlocksClick(event) {
    const actionEl = event.target.closest('[data-action]')
    if (!actionEl) return

    const blockEl = actionEl.closest('.ed-block')
    if (!blockEl) return

    const block = findBlock(blockEl.dataset.blockId)
    if (!block) return

    const action = actionEl.dataset.action
    const index = Number(actionEl.dataset.index)
    const blockIndex = state.blocks.indexOf(block)

    if (action === 'delete') {
      state.blocks.splice(blockIndex, 1)
      renderBlocks()
      markDirty()
      return
    }

    if (action === 'move-up' && blockIndex > 0) {
      state.blocks[blockIndex] = state.blocks[blockIndex - 1]
      state.blocks[blockIndex - 1] = block
      renderBlocks()
      markDirty()
      return
    }

    if (action === 'move-down' && blockIndex < state.blocks.length - 1) {
      state.blocks[blockIndex] = state.blocks[blockIndex + 1]
      state.blocks[blockIndex + 1] = block
      renderBlocks()
      markDirty()
      return
    }

    if (action === 'duplicate') {
      const copy = clone(block)
      duplicateIds(copy)
      state.blocks.splice(blockIndex + 1, 0, copy)
      renderBlocks()
      markDirty()
      return
    }

    if (action === 'add-list-item') {
      block.items = Array.isArray(block.items) ? block.items : []
      block.items.push('')
      renderBlocks()
      markDirty()
      return
    }

    if (action === 'remove-list-item') {
      block.items.splice(index, 1)
      renderBlocks()
      markDirty()
      return
    }

    if (action === 'choose-image') {
      openMedia((media) => {
        block.url = media.url
        if (!block.alt) block.alt = media.alt || ''
        renderBlocks()
        markDirty()
      })
      return
    }

    if (action === 'clear-image') {
      block.url = ''
      renderBlocks()
      markDirty()
      return
    }

    if (action === 'add-gallery-image') {
      openMedia((media) => {
        block.items = Array.isArray(block.items) ? block.items : []
        block.items.push({
          id: uid('img'),
          url: media.url,
          alt: media.alt || '',
          caption: ''
        })
        renderBlocks()
        markDirty()
      })
      return
    }

    if (action === 'remove-gallery-image') {
      block.items.splice(index, 1)
      renderBlocks()
      markDirty()
      return
    }

    if (action === 'add-column') {
      block.items = Array.isArray(block.items) ? block.items : []
      if (block.items.length >= 3) {
        toast('A text block can have up to 3 columns.', 'error')
        return
      }
      block.items.push({ id: uid('col'), title: '', html: '' })
      renderBlocks()
      markDirty()
      return
    }

    if (action === 'remove-column') {
      block.items.splice(index, 1)
      renderBlocks()
      markDirty()
      return
    }

    if (action === 'table-add-row') {
      ensureTableShape(block)
      if (block.rows.length >= 100) {
        toast('A table can have up to 100 rows.', 'error')
        return
      }
      block.rows.push(fitTableRow([], block.headers.length))
      renderBlocks()
      markDirty()
      return
    }

    if (action === 'table-add-column') {
      ensureTableShape(block)
      if (block.headers.length >= MAX_TABLE_COLUMNS) {
        toast(`A table can have up to ${MAX_TABLE_COLUMNS} columns.`, 'error')
        return
      }
      block.headers.push('')
      block.rows.forEach((row) => row.push(emptyTableCell()))
      renderBlocks()
      markDirty()
      return
    }

    if (action === 'table-remove-row') {
      if (block.rows.length <= 1) {
        toast('A table needs at least one row.', 'error')
        return
      }
      block.rows.pop()
      renderBlocks()
      markDirty()
      return
    }

    if (action === 'table-remove-column') {
      if (block.headers.length <= 1) {
        toast('A table needs at least one column.', 'error')
        return
      }
      block.headers.pop()
      block.rows = block.rows.map((row) => fitTableRow(row, block.headers.length))
      renderBlocks()
      markDirty()
      return
    }

    if (action === 'table-cell-image') {
      const rowIndex = Number(actionEl.dataset.rowIndex)
      const cellIndex = Number(actionEl.dataset.cellIndex)
      const cell = tableCellAt(block, rowIndex, cellIndex)
      if (!cell) return

      openMedia((media) => {
        const image = `<img src="${esc(media.url)}" alt="${esc(media.alt || '')}" width="80">`
        cell.html = `${cell.html || ''}${cell.html ? ' ' : ''}${image}`
        renderBlocks()
        markDirty()
      })
      return
    }

    if (action === 'table-cell-clear') {
      const cell = tableCellAt(block, Number(actionEl.dataset.rowIndex), Number(actionEl.dataset.cellIndex))
      if (!cell) return
      cell.html = ''
      renderBlocks()
      markDirty()
    }
  }

  function sectionHeadingField(section) {
    return `
      <input
        class="ed-input"
        type="text"
        data-ib-field="section-heading"
        data-section-id="${esc(section.id)}"
        value="${esc(section.heading || '')}"
        placeholder="Section heading (optional)"
      >
    `
  }

  function renderRowEditor(section, row, index) {
    return `
      <div class="ed-row-editor">
        <input
          class="ed-input ed-row-label"
          type="text"
          data-ib-row-field="label"
          data-section-id="${esc(section.id)}"
          data-row-index="${index}"
          value="${esc(row.label || '')}"
          placeholder="Label"
        >
        <div
          class="ed-rich"
          contenteditable="true"
          data-ib-row-field="value"
          data-section-id="${esc(section.id)}"
          data-row-index="${index}"
          data-placeholder="Value"
        >${row.value || ''}</div>
        <button type="button" class="ed-icon-btn ed-icon-btn-danger" data-ib-action="remove-row" data-row-index="${index}" title="Remove row">×</button>
      </div>
    `
  }

  function renderItemEditor(item) {
    const children = Array.isArray(item.children) ? item.children : []

    return `
      <div class="ed-item-editor" data-ib-item-id="${esc(item.id)}">
        <div class="ed-item-line">
          <input class="ed-input" type="text" data-ib-item-field="icon" data-ib-item-id="${esc(item.id)}" value="${esc(item.icon || '')}" placeholder="Icon">
          <input class="ed-input" type="text" data-ib-item-field="text" data-ib-item-id="${esc(item.id)}" value="${esc(item.text || '')}" placeholder="Item text">
          <input class="ed-input ed-item-trailing" type="text" data-ib-item-field="trailingIcon" data-ib-item-id="${esc(item.id)}" value="${esc(item.trailingIcon || '')}" placeholder="†">
          <button type="button" class="ed-icon-btn ed-icon-btn-danger" data-ib-action="remove-item" title="Remove item">×</button>
        </div>
        <div class="ed-item-actions">
          <button type="button" class="ed-btn" data-ib-action="add-child">Add child</button>
        </div>
        ${children.length ? `
          <div class="ed-item-children">
            ${children.map((child) => renderItemEditor(child)).join('')}
          </div>
        ` : ''}
      </div>
    `
  }

  function renderGroupEditor(section, column, group) {
    return `
      <div class="ed-infobox-group-editor" data-ib-group-id="${esc(group.id)}">
        <div class="ed-infobox-group-head">
          <input
            class="ed-input"
            type="text"
            data-ib-field="group-heading"
            data-section-id="${esc(section.id)}"
            data-column-id="${esc(column.id)}"
            data-group-id="${esc(group.id)}"
            value="${esc(group.heading || '')}"
            placeholder="Group heading (optional)"
          >
          <button type="button" class="ed-icon-btn ed-icon-btn-danger" data-ib-action="remove-group" title="Remove group">×</button>
        </div>
        ${(group.items || []).map((item) => renderItemEditor(item)).join('')}
        <button type="button" class="ed-btn" data-ib-action="add-item">Add item</button>
      </div>
    `
  }

  function renderColumnEditor(section, column) {
    return `
      <div class="ed-infobox-column-editor" data-ib-column-id="${esc(column.id)}">
        <div class="ed-infobox-group-head">
          <input
            class="ed-input"
            type="text"
            data-ib-field="column-heading"
            data-section-id="${esc(section.id)}"
            data-column-id="${esc(column.id)}"
            value="${esc(column.heading || '')}"
            placeholder="Column heading (optional)"
          >
          <button type="button" class="ed-icon-btn ed-icon-btn-danger" data-ib-action="remove-column" title="Remove column">×</button>
        </div>
        ${(column.groups || []).map((group) => renderGroupEditor(section, column, group)).join('')}
        <button type="button" class="ed-btn" data-ib-action="add-group">Add group</button>
      </div>
    `
  }

  function renderSectionBody(section) {
    if (section.type === 'rows') {
      return `
        ${sectionHeadingField(section)}
        ${(section.rows || []).map((row, index) => renderRowEditor(section, row, index)).join('')}
        <div class="ed-inline-actions">
          <button type="button" class="ed-btn" data-ib-action="add-row">Add row</button>
        </div>
      `
    }

    if (section.type === 'columns') {
      return `
        ${sectionHeadingField(section)}
        <div class="ed-inline-actions">
          <button type="button" class="ed-btn" data-ib-action="add-column">Add column</button>
        </div>
        <div class="ed-infobox-columns">
          ${(section.columns || []).map((column) => renderColumnEditor(section, column)).join('')}
        </div>
      `
    }

    if (section.type === 'heading') {
      return `
        <input
          class="ed-input"
          type="text"
          data-ib-field="section-text"
          data-section-id="${esc(section.id)}"
          value="${esc(section.text || '')}"
          placeholder="Group heading"
        >
      `
    }

    return ''
  }

  function renderSection(section, index, total) {
    return `
      <div class="ed-infobox-section" data-ib-section-id="${esc(section.id)}">
        <div class="ed-infobox-section-head">
          <span class="ed-infobox-section-title">${esc(SECTION_LABELS[section.type] || section.type)}</span>
          <div class="ed-block-controls">
            <button type="button" class="ed-icon-btn" data-ib-action="move-section-up" ${index === 0 ? 'disabled' : ''} title="Move section up">↑</button>
            <button type="button" class="ed-icon-btn" data-ib-action="move-section-down" ${index === total - 1 ? 'disabled' : ''} title="Move section down">↓</button>
            <button type="button" class="ed-icon-btn ed-icon-btn-danger" data-ib-action="remove-section" title="Remove section">×</button>
          </div>
        </div>
        <div class="ed-infobox-section-body">
          ${renderSectionBody(section)}
        </div>
      </div>
    `
  }

  function renderInfoboxImage(image, index, total) {
    return `
      <div class="ed-infobox-image" data-ib-image-id="${esc(image.id)}">
        <img src="${esc(image.url)}" alt="">
        <input class="ed-input" type="text" data-ib-image-field="alt" data-ib-image-id="${esc(image.id)}" value="${esc(image.alt || '')}" placeholder="Alt text">
        <input class="ed-input" type="text" data-ib-image-field="caption" data-ib-image-id="${esc(image.id)}" value="${esc(image.caption || '')}" placeholder="Image caption">
        <div class="ed-infobox-image-actions">
          <button type="button" class="ed-icon-btn" data-ib-action="move-image-up" ${index === 0 ? 'disabled' : ''} title="Move image up">↑</button>
          <button type="button" class="ed-icon-btn" data-ib-action="move-image-down" ${index === total - 1 ? 'disabled' : ''} title="Move image down">↓</button>
          <button type="button" class="ed-btn ed-btn-danger" data-ib-action="remove-image">Remove</button>
        </div>
      </div>
    `
  }

  function renderInfobox() {
    el.infoboxToggle.checked = Boolean(state.infobox)

    if (!state.infobox) {
      el.infoboxBuilder.innerHTML = '<div class="ed-infobox-disabled">Enable the infobox to add a summary panel to the article.</div>'
      return
    }

    const infobox = state.infobox
    const images = Array.isArray(infobox.images) ? infobox.images : []
    const sections = Array.isArray(infobox.sections) ? infobox.sections : []

    el.infoboxBuilder.innerHTML = `
      <div class="ed-grid-2 ed-infobox-grid">
        <label class="ed-field ed-span-2">
          <span>Infobox title</span>
          <input class="ed-input" type="text" data-ib-field="title" value="${esc(infobox.title || '')}" placeholder="Infobox title">
        </label>
        <label class="ed-field">
          <span>Subtitle</span>
          <input class="ed-input" type="text" data-ib-field="subtitle" value="${esc(infobox.subtitle || '')}" placeholder="Subtitle">
        </label>
        <label class="ed-field">
          <span>Kicker</span>
          <input class="ed-input" type="text" data-ib-field="kicker" value="${esc(infobox.kicker || '')}" placeholder="Kicker">
        </label>
        <label class="ed-field ed-span-2">
          <span>Caption</span>
          <input class="ed-input" type="text" data-ib-field="caption" value="${esc(infobox.caption || '')}" placeholder="Caption">
        </label>
        <label class="ed-field ed-span-2">
          <span>Gallery caption</span>
          <input class="ed-input" type="text" data-ib-field="galleryCaption" value="${esc(infobox.galleryCaption || '')}" placeholder="Caption under the image gallery">
        </label>
        <label class="ed-field">
          <span>Gallery columns</span>
          <select class="ed-select" data-ib-field="galleryColumns">
            ${option(2, '2 columns', infobox.galleryColumns)}
            ${option(3, '3 columns', infobox.galleryColumns)}
          </select>
        </label>
      </div>

      ${images.length ? `
        <div class="ed-infobox-image-grid">
          ${images.map((image, index) => renderInfoboxImage(image, index, images.length)).join('')}
        </div>
      ` : '<div class="ed-empty">No infobox images yet.</div>'}

      <div class="ed-inline-actions">
        <button type="button" class="ed-btn" data-ib-action="add-image">Add infobox image</button>
      </div>

      <div class="ed-inline-actions">
        <select id="infobox-section-type" class="ed-select ed-select-sm">
          <option value="rows">Rows</option>
          <option value="columns">Columns</option>
          <option value="heading">Heading</option>
        </select>
        <button type="button" class="ed-btn" data-ib-action="add-section">Add section</button>
      </div>

      <div class="ed-infobox-sections">
        ${sections.length ? sections.map((section, index) => renderSection(section, index, sections.length)).join('') : '<div class="ed-empty">No sections yet. Add one above.</div>'}
      </div>
    `
  }

  function makeColumn() {
    return {
      id: uid('icol'),
      heading: '',
      groups: [
        {
          id: uid('grp'),
          heading: '',
          items: []
        }
      ]
    }
  }

  function makeItem() {
    return {
      id: uid('item'),
      text: '',
      icon: '',
      trailingIcon: '',
      children: []
    }
  }

  function makeDefaultInfobox() {
    return {
      title: el.title.value.trim(),
      subtitle: '',
      kicker: '',
      caption: '',
      images: [],
      galleryCaption: '',
      galleryColumns: 2,
      sections: [
        {
          id: uid('sec'),
          type: 'rows',
          heading: 'Overview',
          rows: [{ label: '', value: '' }]
        }
      ]
    }
  }

  function addSection(type) {
    if (!state.infobox) return

    if (type === 'columns') {
      state.infobox.sections.push({
        id: uid('sec'),
        type: 'columns',
        heading: '',
        columns: [makeColumn(), makeColumn()]
      })
    } else if (type === 'heading') {
      state.infobox.sections.push({
        id: uid('sec'),
        type: 'heading',
        text: ''
      })
    } else {
      state.infobox.sections.push({
        id: uid('sec'),
        type: 'rows',
        heading: '',
        rows: [{ label: '', value: '' }]
      })
    }

    renderInfobox()
    markDirty()
  }

  function onInfoboxInput(event) {
    const target = event.target
    const field = target.dataset.ibField

    if (field) {
      if (field === 'galleryColumns') return

      if (field === 'section-heading') {
        const section = findSection(target.dataset.sectionId)
        if (!section) return
        section.heading = target.value
      } else if (field === 'section-text') {
        const section = findSection(target.dataset.sectionId)
        if (!section) return
        section.text = target.value
      } else if (field === 'column-heading') {
        const column = findColumn(target.dataset.sectionId, target.dataset.columnId)
        if (!column) return
        column.heading = target.value
      } else if (field === 'group-heading') {
        const group = findGroup(target.dataset.sectionId, target.dataset.columnId, target.dataset.groupId)
        if (!group) return
        group.heading = target.value
      } else {
        state.infobox[field] = target.value
      }

      markDirty()
      return
    }

    const rowField = target.dataset.ibRowField

    if (rowField) {
      const section = findSection(target.dataset.sectionId)
      if (!section) return

      const row = (section.rows || [])[Number(target.dataset.rowIndex)]
      if (!row) return

      row[rowField] = target.isContentEditable ? target.innerHTML : target.value
      markDirty()
      return
    }

    const imageField = target.dataset.ibImageField

    if (imageField) {
      const image = (state.infobox.images || []).find((item) => item.id === target.dataset.ibImageId)
      if (!image) return

      image[imageField] = target.value
      markDirty()
      return
    }

    const itemField = target.dataset.ibItemField

    if (itemField) {
      const context = findItemContext(target.dataset.ibItemId)
      if (!context) return

      context.item[itemField] = target.value
      markDirty()
    }
  }

  function onInfoboxChange(event) {
    const field = event.target.dataset.ibField

    if (field === 'galleryColumns') {
      state.infobox.galleryColumns = Number(event.target.value) >= 3 ? 3 : 2
      markDirty()
    }
  }

  function commitInfobox() {
    renderInfobox()
    markDirty()
  }

  function onInfoboxClick(event) {
    const actionEl = event.target.closest('[data-ib-action]')
    if (!actionEl) return

    const action = actionEl.dataset.ibAction
    const sectionEl = actionEl.closest('[data-ib-section-id]')
    const columnEl = actionEl.closest('[data-ib-column-id]')
    const groupEl = actionEl.closest('[data-ib-group-id]')
    const itemEl = actionEl.closest('[data-ib-item-id]')
    const imageEl = actionEl.closest('[data-ib-image-id]')

    const section = sectionEl ? findSection(sectionEl.dataset.ibSectionId) : null
    const column = columnEl && section ? findColumn(section.id, columnEl.dataset.ibColumnId) : null
    const group = groupEl && column ? findGroup(section.id, column.id, groupEl.dataset.ibGroupId) : null
    const imageId = imageEl ? imageEl.dataset.ibImageId : null

    if (action === 'add-section') {
      const select = document.getElementById('infobox-section-type')
      addSection(select ? select.value : 'rows')
      return
    }

    if (action === 'add-image') {
      openMedia((media) => {
        state.infobox.images = Array.isArray(state.infobox.images) ? state.infobox.images : []
        state.infobox.images.push({
          id: uid('img'),
          url: media.url,
          alt: media.alt || '',
          caption: ''
        })
        commitInfobox()
      })
      return
    }

    if (action === 'remove-image' && imageId) {
      state.infobox.images = state.infobox.images.filter((image) => image.id !== imageId)
      commitInfobox()
      return
    }

    if ((action === 'move-image-up' || action === 'move-image-down') && imageId) {
      const images = state.infobox.images
      const index = images.findIndex((image) => image.id === imageId)
      const next = action === 'move-image-up' ? index - 1 : index + 1

      if (index >= 0 && next >= 0 && next < images.length) {
        const temp = images[index]
        images[index] = images[next]
        images[next] = temp
        commitInfobox()
      }
      return
    }

    if (!section) return

    if (action === 'remove-section') {
      state.infobox.sections = state.infobox.sections.filter((item) => item.id !== section.id)
      commitInfobox()
      return
    }

    if (action === 'move-section-up' || action === 'move-section-down') {
      const sections = state.infobox.sections
      const index = sections.findIndex((item) => item.id === section.id)
      const next = action === 'move-section-up' ? index - 1 : index + 1

      if (index >= 0 && next >= 0 && next < sections.length) {
        const temp = sections[index]
        sections[index] = sections[next]
        sections[next] = temp
        commitInfobox()
      }
      return
    }

    if (action === 'add-row') {
      section.rows = Array.isArray(section.rows) ? section.rows : []
      section.rows.push({ label: '', value: '' })
      commitInfobox()
      return
    }

    if (action === 'remove-row') {
      section.rows.splice(Number(actionEl.dataset.rowIndex), 1)
      commitInfobox()
      return
    }

    if (action === 'add-column') {
      section.columns = Array.isArray(section.columns) ? section.columns : []
      if (section.columns.length >= 3) {
        toast('An infobox section can have up to 3 columns.', 'error')
        return
      }
      section.columns.push(makeColumn())
      commitInfobox()
      return
    }

    if (action === 'remove-column' && column) {
      section.columns = section.columns.filter((item) => item.id !== column.id)
      commitInfobox()
      return
    }

    if (action === 'add-group' && column) {
      column.groups = Array.isArray(column.groups) ? column.groups : []
      column.groups.push({ id: uid('grp'), heading: '', items: [] })
      commitInfobox()
      return
    }

    if (action === 'remove-group' && group && column) {
      column.groups = column.groups.filter((item) => item.id !== group.id)
      commitInfobox()
      return
    }

    if (action === 'add-item' && group) {
      group.items = Array.isArray(group.items) ? group.items : []
      group.items.push(makeItem())
      commitInfobox()
      return
    }

    if (action === 'remove-item' && itemEl) {
      const context = findItemContext(itemEl.dataset.ibItemId)
      if (!context) return

      const index = context.parentItems.indexOf(context.item)
      if (index >= 0) context.parentItems.splice(index, 1)
      commitInfobox()
      return
    }

    if (action === 'add-child' && itemEl) {
      const context = findItemContext(itemEl.dataset.ibItemId)
      if (!context) return

      context.item.children = Array.isArray(context.item.children) ? context.item.children : []
      context.item.children.push(makeItem())
      commitInfobox()
    }
  }

  function renderMediaTiles(media) {
    const samples = SAMPLE_MEDIA.map((item) => mediaTile(item, true))
    const uploaded = media.map((item) => mediaTile(item, false))

    el.mediaGrid.innerHTML = [...samples, ...uploaded].join('')
  }

  function mediaTile(item, isSample) {
    return `
      <button
        type="button"
        class="ed-media-tile"
        data-url="${esc(item.url)}"
        data-alt="${esc(item.alt || item.filename || '')}"
      >
        <img src="${esc(item.url)}" alt="">
        <span>${esc(item.filename || 'Image')}${isSample ? ' · demo' : ''}</span>
      </button>
    `
  }

  async function loadMedia() {
    el.mediaGrid.innerHTML = '<div class="ed-empty">Loading media...</div>'

    let media = []

    try {
      const data = await api('/api/media')
      media = Array.isArray(data.media) ? data.media : []
    } catch (error) {
      toast(error.message, 'error')
    }

    renderMediaTiles(media)
  }

  function openMedia(callback) {
    state.mediaTarget = typeof callback === 'function' ? callback : null
    el.mediaFile.value = ''
    el.mediaUploadStatus.textContent = ''
    showModal('media-modal')
    loadMedia()
  }

  function onMediaGridClick(event) {
    const tile = event.target.closest('.ed-media-tile')
    if (!tile) return

    const media = {
      url: tile.dataset.url,
      alt: tile.dataset.alt || ''
    }

    const callback = state.mediaTarget
    hideModal('media-modal')

    if (callback) callback(media)
  }

  async function uploadMedia() {
    const file = el.mediaFile.files && el.mediaFile.files[0]

    if (!file) {
      toast('Choose an image first.', 'error')
      return
    }

    el.mediaUploadBtn.disabled = true
    el.mediaUploadBtn.textContent = 'Uploading...'
    el.mediaUploadStatus.textContent = ''

    try {
      const form = new FormData()
      form.append('file', file)

      const response = await fetch('/api/media', {
        method: 'POST',
        body: form
      })

      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        throw new Error(data.error || 'Upload failed.')
      }

      el.mediaFile.value = ''
      el.mediaUploadStatus.textContent = 'Uploaded.'
      toast('Image uploaded.', 'success')
      await loadMedia()
    } catch (error) {
      toast(error.message, 'error')
    } finally {
      el.mediaUploadBtn.disabled = false
      el.mediaUploadBtn.textContent = 'Upload'
    }
  }

  function hideToolbar() {
    el.toolbar.hidden = true
    state.toolbarTarget = null
  }

  function updateToolbar() {
    const selection = window.getSelection()

    if (!selection || selection.rangeCount === 0) {
      hideToolbar()
      return
    }

    const range = selection.getRangeAt(0)
    const node = range.commonAncestorContainer
    const element = node.nodeType === 1 ? node : node.parentElement
    const editable = element ? element.closest('[contenteditable="true"]') : null

    if (!editable || range.collapsed) {
      hideToolbar()
      return
    }

    const rect = range.getBoundingClientRect()

    if (!rect || (!rect.width && !rect.height)) {
      hideToolbar()
      return
    }

    state.toolbarTarget = editable
    el.toolbar.hidden = false

    const width = el.toolbar.offsetWidth || 200
    const height = el.toolbar.offsetHeight || 36
    const left = Math.min(Math.max(8, rect.left), window.innerWidth - width - 8)
    const top = Math.max(8, rect.top - height - 8)

    el.toolbar.style.left = `${left}px`
    el.toolbar.style.top = `${top}px`
  }

  function onToolbarClick(event) {
    const button = event.target.closest('button[data-command]')
    if (!button) return

    const target = state.toolbarTarget
    if (!target) return

    const command = button.dataset.command
    const selection = window.getSelection()

    if (command === 'link') {
      if (!selection || selection.rangeCount === 0 || selection.getRangeAt(0).collapsed) {
        toast('Select text to add a link.', 'error')
        return
      }

      let href = window.prompt('Link URL', 'https://')

      if (!href) return

      href = href.trim()

      if (!/^(https?:\/\/|\/|mailto:)/i.test(href)) {
        href = `https://${href}`
      }

      document.execCommand('createLink', false, href)
    } else if (command === 'unlink') {
      document.execCommand('unlink', false, null)
    } else {
      document.execCommand(command, false, null)
    }

    target.dispatchEvent(new Event('input', { bubbles: true }))
    updateToolbar()
  }

  function collectPayload() {
    return {
      title: el.title.value.trim(),
      subtitle: el.subtitle.value.trim(),
      hatnote: el.hatnote.value.trim(),
      status: el.status.value,
      categories: el.categories.value
        .split(',')
        .map((category) => category.trim())
        .filter(Boolean),
      content: {
        blocks: state.blocks
      },
      infobox: state.infobox
    }
  }

  function applySavedArticle(article) {
    state.mode = 'edit'
    state.slug = article.slug
    state.savedStatus = article.status
    state.blocks = clone(article.content && Array.isArray(article.content.blocks) ? article.content.blocks : [])
    state.infobox = article.infobox ? clone(article.infobox) : null
    state.lastInfobox = null
    state.dirty = false

    app.dataset.mode = state.mode
    app.dataset.slug = state.slug

    const modeLabel = document.querySelector('.ed-mode')

    if (modeLabel) {
      modeLabel.textContent = 'Editing article'
    }

    el.title.value = article.title
    el.subtitle.value = article.subtitle || ''
    el.hatnote.value = article.hatnote || ''
    el.status.value = article.status
    el.categories.value = (article.categories || []).map((category) => category.name).join(', ')

    el.backLink.href = `/wiki/${article.slug}`
    el.deleteBtn.hidden = false

    syncViewLink()

    window.history.replaceState(null, '', `/wiki/${encodeURIComponent(article.slug)}/edit`)
    document.title = `Edit ${article.title} · CBWAwiki editor`

    ensureClientIds()
    renderBlocks()
    renderInfobox()
    hideToolbar()
    setSaveStatus('Saved', 'is-saved')
  }

  async function saveArticle() {
    if (state.saving) return

    const payload = collectPayload()

    if (!payload.title) {
      toast('Add a title before saving.', 'error')
      el.title.focus()
      return
    }

    state.saving = true
    el.saveBtn.disabled = true
    el.saveBtn.textContent = 'Saving...'
    setSaveStatus('Saving...')

    try {
      const isCreate = state.mode === 'create'
      const url = isCreate ? '/api/wiki' : `/api/wiki/${encodeURIComponent(state.slug)}`
      const result = await api(url, {
        method: isCreate ? 'POST' : 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })

      applySavedArticle(result.article)
      toast('Article saved.', 'success')
    } catch (error) {
      setSaveStatus('Save failed', 'is-error')
      toast(error.message, 'error')
    } finally {
      state.saving = false
      el.saveBtn.disabled = false
      el.saveBtn.textContent = 'Save'
    }
  }

  async function previewArticle() {
    el.previewBtn.disabled = true
    el.previewBtn.textContent = 'Loading...'

    try {
      const response = await fetch('/api/wiki/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(collectPayload())
      })

      if (!response.ok) {
        const data = await response.json().catch(() => ({}))
        throw new Error(data.error || 'Preview failed.')
      }

      el.previewFrame.srcdoc = await response.text()
      showModal('preview-modal')
    } catch (error) {
      toast(error.message, 'error')
    } finally {
      el.previewBtn.disabled = false
      el.previewBtn.textContent = 'Preview'
    }
  }

  async function deleteArticle() {
    if (!state.slug) return
    if (!window.confirm('Delete this article? This cannot be undone.')) return

    try {
      await api(`/api/wiki/${encodeURIComponent(state.slug)}`, { method: 'DELETE' })
      state.dirty = false
      window.location.href = '/home'
    } catch (error) {
      toast(error.message, 'error')
    }
  }

  function bindEvents() {
    el.title.addEventListener('input', markDirty)
    el.subtitle.addEventListener('input', markDirty)
    el.hatnote.addEventListener('input', markDirty)
    el.categories.addEventListener('input', markDirty)

    el.status.addEventListener('change', () => {
      markDirty()
    })

    el.saveBtn.addEventListener('click', saveArticle)
    el.previewBtn.addEventListener('click', previewArticle)
    el.deleteBtn.addEventListener('click', deleteArticle)

    el.addBlockBtn.addEventListener('click', () => {
      addBlock(el.blockType.value)
    })

    el.blocks.addEventListener('input', onBlocksInput)
    el.blocks.addEventListener('change', onBlocksChange)
    el.blocks.addEventListener('click', onBlocksClick)

    el.infoboxToggle.addEventListener('change', () => {
      if (el.infoboxToggle.checked) {
        state.infobox = state.lastInfobox || makeDefaultInfobox()
        state.lastInfobox = null
      } else {
        state.lastInfobox = state.infobox
        state.infobox = null
      }

      renderInfobox()
      markDirty()
    })

    el.infoboxBuilder.addEventListener('input', onInfoboxInput)
    el.infoboxBuilder.addEventListener('change', onInfoboxChange)
    el.infoboxBuilder.addEventListener('click', onInfoboxClick)

    el.mediaGrid.addEventListener('click', onMediaGridClick)
    el.mediaUploadBtn.addEventListener('click', uploadMedia)

    el.toolbar.addEventListener('mousedown', (event) => {
      if (event.target.closest('button')) event.preventDefault()
    })
    el.toolbar.addEventListener('click', onToolbarClick)

    document.querySelectorAll('[data-close]').forEach((element) => {
      element.addEventListener('click', () => {
        const modal = element.closest('.ed-modal')
        if (modal) hideModal(modal.id)
      })
    })

    document.addEventListener('selectionchange', updateToolbar)
    window.addEventListener('scroll', hideToolbar, true)

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        hideModal('media-modal')
        hideModal('preview-modal')
        hideToolbar()
      }

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault()
        saveArticle()
      }
    })

    window.addEventListener('beforeunload', (event) => {
      if (!state.dirty) return
      event.preventDefault()
      event.returnValue = ''
    })
  }

  function init() {
    el.title.value = initial.title || ''
    el.subtitle.value = initial.subtitle || ''
    el.hatnote.value = initial.hatnote || ''
    el.status.value = initial.status || 'draft'
    el.categories.value = (initial.categories || [])
      .map((category) => (typeof category === 'string' ? category : category.name))
      .filter(Boolean)
      .join(', ')

    ensureClientIds()
    renderBlocks()
    renderInfobox()
    syncViewLink()
    setSaveStatus('Ready')
    bindEvents()
  }

  init()
})()
