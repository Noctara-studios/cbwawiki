
const esc = (s) => String(s ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const escText = (s) => String(s ?? '').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const str = (v) => String(v ?? '').trim()

const parseJson = (v, fallback) => {
    if (typeof v !== 'string') return v ?? fallback
    try { return JSON.parse(v) } catch (e) { return fallback }
}

const safeUrl = (u, { allowData = false } = {}) => {
    u = str(u)
    if (/^(https?:\/\/|\/(?!\/)|#|mailto:)/i.test(u)) return u
    if (allowData && /^data:image\/(png|jpe?g|gif|webp);/i.test(u)) return u
    return null
}

const ALLOWED = new Set(['b', 'strong', 'i', 'em', 'u', 's', 'mark', 'code', 'sub', 'sup', 'br', 'a'])

function inline(html) {
    const s = String(html ?? '')
    const re = /<(\/?)([a-z][a-z0-9]*)\b([^>]*)>/gi
    let out = '', last = 0, m
    while ((m = re.exec(s))) {
        out += escText(s.slice(last, m.index))
        last = re.lastIndex
        const close = m[1] === '/', tag = m[2].toLowerCase(), attrs = m[3]
        if (!ALLOWED.has(tag)) continue
        if (tag === 'br') { if (!close) out += '<br>'; continue }
        if (close) { out += '</' + tag + '>'; continue }
        if (tag === 'a') {
            const h = /href\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(attrs)
            const url = h ? safeUrl((h[1] ?? h[2]).replace(/&amp;/g, '&')) : null
            const red = /class\s*=\s*["'][^"']*\bnew\b/i.test(attrs)
            out += url ? '<a href="' + esc(url) + '"' + (red ? ' class="new"' : '') + '>' : '<a>'
            continue
        }
        out += '<' + tag + '>'
    }
    return out + escText(s.slice(last))
}

const paragraphs = (text) => String(text ?? '').split(/\n{2,}/).map(p => p.trim()).filter(Boolean)
    .map(p => '<p>' + inline(p).replace(/\r?\n/g, '<br>') + '</p>')

const refLabel = (url) => url.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '')

const OLD_BLOCK_TYPES = new Set(['paragraph', 'heading', 'list', 'quote', 'image', 'gallery', 'columns', 'table', 'callout', 'divider'])

function contentBlocks(raw) {
    let c = parseJson(raw, null)
    if (c === null && typeof raw === 'string' && raw.trim() !== 'null') c = raw
    if (typeof c === 'string') c = { blocks: [{ type: 'regular', description: c }] }
    if (Array.isArray(c)) c = { blocks: c }
    return c && Array.isArray(c.blocks) ? c.blocks : []
}

const referenceValues = (value) => {
    const list = Array.isArray(value) ? value : [value]
    return list
        .reduce((all, item) => all.concat(String(item ?? '').split(/\r?\n/)), [])
        .map(item => str(item))
        .filter(Boolean)
}

const blockReferences = (block) => referenceValues(block.refferences ?? block.references ?? block.reference ?? block.ref)

const anchorId = (value) => str(value).replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'section'

function renderOldBlock(b, type, addRefs, sup) {
    const refsSups = () => addRefs(blockReferences(b)).map(sup).join('')
    const refsBlock = () => {
        const sups = refsSups()
        return sups ? '<div class="wk-block-refs">' + sups + '</div>' : ''
    }

    if (type === 'paragraph') {
        const body = inline(str(b.html)).replace(/\r?\n/g, '<br>')
        const content = body + refsSups()
        return content ? '<p>' + content + '</p>' : ''
    }

    if (type === 'heading') {
        const level = [2, 3, 4].includes(Number(b.level)) ? Number(b.level) : 2
        const id = anchorId(b.anchor || b.text)
        const sups = addRefs(blockReferences(b)).map(sup).join('')
        return '<h' + level + ' id="' + esc(id) + '">' + esc(str(b.text)) + sups + '</h' + level + '>'
    }

    if (type === 'list') {
        const tag = b.ordered ? 'ol' : 'ul'
        const items = (Array.isArray(b.items) ? b.items : [])
            .map(item => '<li>' + inline(item) + '</li>')
            .filter(item => item !== '<li></li>')
        return items.length ? '<' + tag + '>' + items.join('') + '</' + tag + '>' + refsBlock() : ''
    }

    if (type === 'quote') {
        const body = inline(str(b.html)).replace(/\r?\n/g, '<br>') + refsSups()
        if (!body && !b.source) return ''
        return '<blockquote><p>' + body + '</p>'
            + (str(b.source) ? '<cite>' + esc(str(b.source)) + '</cite>' : '')
            + '</blockquote>'
    }

    if (type === 'image') {
        const src = safeUrl(b.url)
        if (!src) return ''
        const align = ['left', 'center', 'full', 'right'].includes(b.align) ? b.align : 'right'
        const size = ['medium', 'full', 'thumb'].includes(b.size) ? b.size : 'thumb'
        const classes = ['wk-image', align, 'size-' + size]
        if (align === 'full') classes.push('wk-wide')
        const caption = str(b.caption)
        return '<figure class="' + classes.join(' ') + '">'
            + '<img src="' + esc(src) + '" alt="' + esc(str(b.alt)) + '" loading="lazy">'
            + (caption ? '<figcaption>' + esc(caption) + '</figcaption>' : '')
            + '</figure>' + refsBlock()
    }

    if (type === 'gallery') {
        const cols = Number(b.columns) >= 3 ? 3 : 2
        const items = (Array.isArray(b.items) ? b.items : [])
            .map(item => {
                if (typeof item === 'string') item = { url: item }
                if (!item || typeof item !== 'object') return ''
                const src = safeUrl(item.url || item.src)
                if (!src) return ''
                const caption = str(item.caption)
                return '<figure class="wk-gallery-item">'
                    + '<img src="' + esc(src) + '" alt="' + esc(str(item.alt)) + '" loading="lazy">'
                    + (caption ? '<figcaption>' + esc(caption) + '</figcaption>' : '')
                    + '</figure>'
            })
            .filter(Boolean)
        if (!items.length) return ''
        return '<div class="wk-gallery" style="--wk-gallery-cols:' + cols + '">' + items.join('') + '</div>' + refsBlock()
    }

    if (type === 'columns') {
        const input = Array.isArray(b.items) ? b.items : []
        const columns = input.map(column => {
            if (typeof column === 'string') column = { html: column }
            if (!column || typeof column !== 'object') return ''
            const title = str(column.title)
            const body = inline(str(column.html)).replace(/\r?\n/g, '<br>')
            return '<div class="wk-column">'
                + (title ? '<h4 class="wk-column-title">' + esc(title) + '</h4>' : '')
                + (body ? '<p>' + body + '</p>' : '<p class="wk-empty">Empty column.</p>')
                + '</div>'
        }).filter(Boolean)
        if (!columns.length) return ''
        return '<div class="wk-columns" style="--wk-cols:' + columns.length + '">' + columns.join('') + '</div>' + refsBlock()
    }

    if (type === 'table') {
        const headers = (Array.isArray(b.headers) ? b.headers : []).map(h => inline(h))
        const rawRows = Array.isArray(b.rows) ? b.rows : []
        const rows = rawRows.map(row => {
            const cells = Array.isArray(row) ? row : (row && Array.isArray(row.cells) ? row.cells : [])
            return cells.map(cell => {
                if (typeof cell === 'string') return { html: cell, colspan: 1, align: 'left' }
                if (!cell || typeof cell !== 'object') return { html: '', colspan: 1, align: 'left' }
                return {
                    html: inline(cell.html),
                    colspan: Math.max(1, Number(cell.colspan) || 1),
                    align: ['left', 'center', 'right'].includes(cell.align) ? cell.align : 'left'
                }
            })
        })
        const widest = rows.reduce((max, row) => Math.max(max, row.reduce((sum, cell) => sum + cell.colspan, 0)), 0)
        const count = Math.max(headers.length, widest)
        if (!count) return ''
        const fullHeaders = Array.from({ length: count }, (_, i) => headers[i] || '')
        let table = '<div class="wk-table-scroll"><table class="wikitable">'
        if (str(b.caption)) table += '<caption>' + esc(str(b.caption)) + '</caption>'
        if (b.headerRow !== false) {
            table += '<thead><tr>' + fullHeaders.map(h => '<th scope="col">' + h + '</th>').join('') + '</tr></thead>'
        }
        table += '<tbody>' + rows.map(row => {
            return '<tr>' + row.map((cell, index) => {
                const tag = b.rowHeader && index === 0 ? 'th' : 'td'
                const scope = tag === 'th' ? ' scope="row"' : ''
                const span = cell.colspan > 1 ? ' colspan="' + cell.colspan + '"' : ''
                return '<' + tag + scope + span + ' class="align-' + cell.align + '">' + cell.html + '</' + tag + '>'
            }).join('') + '</tr>'
        }).join('') + '</tbody></table></div>'
        return table + refsBlock()
    }

    if (type === 'callout') {
        const title = str(b.title)
        const body = inline(str(b.html)).replace(/\r?\n/g, '<br>')
        const content = body + refsSups()
        if (!title && !content) return ''
        return '<div class="wk-callout wk-type-important" role="note">'
            + (title ? '<strong>' + esc(title) + '</strong>' : '')
            + (content ? '<p>' + content + '</p>' : '')
            + '</div>'
    }

    if (type === 'divider') return '<hr>' + refsBlock()

    return ''
}

function renderContent(raw) {
    const blocks = contentBlocks(raw)

    const refs = []
    const refIndex = new Map()
    const cited = new Set()

    const addRefs = (v) => referenceValues(v).map(item => {
        if (!refIndex.has(item)) { refs.push(item); refIndex.set(item, refs.length) }
        return refIndex.get(item)
    })
    const sup = (n) => {
        const id = cited.has(n) ? '' : ' id="cite-ref-' + n + '"'
        cited.add(n)
        return '<sup class="wk-ref"' + id + '><a href="#cite-' + n + '">[' + n + ']</a></sup>'
    }

    let html = ''
    for (const b of blocks) {
        if (!b || typeof b !== 'object') continue
        const type = String(b.type || 'regular').toLowerCase().replace(/[^a-z0-9_-]/g, '')

        if (OLD_BLOCK_TYPES.has(type)) {
            const rendered = renderOldBlock(b, type, addRefs, sup)
            if (rendered) html += rendered + '\n'
            continue
        }

        const main = str(b.main ?? b.title ?? b.heading)
        const desc = b.description ?? b.text ?? b.body ?? ''
        const nums = addRefs(b.refferences ?? b.references ?? b.reference ?? b.ref)

        let paras = paragraphs(desc)
        const sups = nums.map(sup).join('')
        if (sups) {
            if (paras.length) paras[paras.length - 1] = paras[paras.length - 1].replace(/<\/p>$/, sups + '</p>')
            else paras = ['<p>' + sups + '</p>']
        }

        if (type === 'important') {
            html += '<div class="wk-callout wk-type-important" role="note">'
                + (main ? '<strong>' + esc(main) + '</strong>' : '') + paras.join('') + '</div>\n'
        } else {
            html += (main ? '<h2>' + esc(main) + '</h2>\n' : '') + paras.join('\n') + '\n'
        }
    }

    if (refs.length) {
        html += '<h2>References</h2>\n<ol id="wk-references" class="wk-references">\n'
        refs.forEach((item, i) => {
            const n = i + 1, url = safeUrl(item)
            html += '<li id="cite-' + n + '"><a class="wk-backref" href="#cite-ref-' + n + '" title="Jump back">\u2191</a> '
                + (url ? '<a href="' + esc(url) + '">' + esc(refLabel(url)) + '</a>' : inline(item)) + '</li>\n'
        })
        html += '</ol>\n'
    }
    return { html, hasContent: html.trim().length > 0, referenceCount: refs.length }
}

const infoboxIcon = (value) => {
    const raw = str(value)
    if (!raw) return ''
    const src = /^(\/(?!\/)|https?:\/\/)/i.test(raw) ? safeUrl(raw, { allowData: true }) : null
    if (src) return '<img class="wk-infobox-icon" src="' + esc(src) + '" alt="">'
    return '<span class="wk-infobox-icon">' + esc(raw) + '</span>'
}

const infoboxItemsHtml = (items, depth = 0) => {
    if (!Array.isArray(items) || !items.length || depth > 6) return ''
    const rows = items.map(item => {
        if (typeof item === 'string') item = { text: item }
        if (!item || typeof item !== 'object') return ''
        const children = infoboxItemsHtml(item.children, depth + 1)
        const text = inline(item.text)
        if (!text && !children && !str(item.icon) && !str(item.trailingIcon)) return ''
        return '<li class="wk-infobox-item">'
            + infoboxIcon(item.icon)
            + '<span class="wk-infobox-item-text">' + text + '</span>'
            + infoboxIcon(item.trailingIcon)
            + children
            + '</li>'
    }).filter(Boolean)
    return rows.length ? '<ul class="wk-infobox-items">' + rows.join('') + '</ul>' : ''
}

function parseInfobox(raw) {
    const ib = parseJson(raw, {})
    const o = ib && typeof ib === 'object' && !Array.isArray(ib) ? ib : {}

    const imgs = Array.isArray(o.images) ? o.images : (o.image ? [o.image] : [])
    const images = imgs.map(i => typeof i === 'string'
        ? { url: i, alt: '' }
        : { url: i && (i.url || i.src || (i.file && i.file.url)), alt: str(i && (i.alt || i.caption)) })
        .map(i => ({ url: safeUrl(i.url, { allowData: true }), alt: i.alt }))
        .filter(i => i.url)

    const mkRows = (rows) => (Array.isArray(rows) ? rows : []).map(r => ({
        label: str(r && r.label),
        html: inline(Array.isArray(r && r.value) ? r.value.join('<br>') : (r && r.value))
    })).filter(r => r.label || r.html)

    const sections = []
    const rawSections = Array.isArray(o.sections) ? o.sections.slice() : []
    if (Array.isArray(o.rows) && o.rows.length) rawSections.unshift({ type: 'rows', heading: '', rows: o.rows })

    rawSections.forEach(s => {
        if (!s || typeof s !== 'object') return
        const stype = str(s.type)
        if (stype === 'heading') {
            const text = str(s.text || s.heading)
            if (text) sections.push({ type: 'heading', heading: text })
            return
        }
        if (stype === 'columns') {
            const columns = (Array.isArray(s.columns) ? s.columns : []).map(column => {
                const groups = (Array.isArray(column && column.groups) ? column.groups : []).map(group => ({
                    heading: str(group && group.heading),
                    itemsHtml: infoboxItemsHtml(group && group.items)
                })).filter(group => group.heading || group.itemsHtml)
                return { heading: str(column && column.heading), groups }
            }).filter(column => column.heading || column.groups.length)
            if (columns.length) sections.push({ type: 'columns', heading: str(s.heading), columns })
            return
        }
        const rows = mkRows(s.rows)
        if (rows.length) sections.push({ type: 'rows', heading: str(s.heading), rows })
    })

    const hasText = Boolean(str(o.title) || str(o.kicker) || str(o.subtitle) || str(o.caption) || str(o.galleryCaption))
    const cols = Math.min(4, Math.max(1, parseInt(o.galleryColumns, 10) || 2))
    return {
        title: str(o.title), kicker: str(o.kicker), subtitle: str(o.subtitle),
        caption: str(o.caption), galleryCaption: str(o.galleryCaption),
        images, cols: images.length > 1 ? cols : 1, sections,
        hasContent: images.length > 0 || sections.length > 0 || hasText
    }
}

function parseCategories(raw) {
    const v = parseJson(raw, [])
    return (Array.isArray(v) ? v : [])
        .map(c => typeof c === 'string'
            ? { name: str(c), slug: '' }
            : { name: str(c && (c.name || c.title || c.slug)), slug: str(c && c.slug) })
        .filter(c => c.name)
}

module.exports = { esc, inline, safeUrl, renderContent, parseInfobox, parseCategories, parseJson, contentBlocks }
