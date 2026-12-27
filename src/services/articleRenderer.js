
const esc = (s) => String(s ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const escText = (s) => s.replace(/</g, '&lt;').replace(/>/g, '&gt;')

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

function contentBlocks(raw) {
    let c = parseJson(raw, null)
    if (c === null && typeof raw === 'string' && raw.trim() !== 'null') c = raw
    if (typeof c === 'string') c = { blocks: [{ type: 'regular', description: c }] }
    if (Array.isArray(c)) c = { blocks: c }
    return c && Array.isArray(c.blocks) ? c.blocks : []
}

function renderContent(raw) {
    const blocks = contentBlocks(raw)

    const refs = []
    const refIndex = new Map()
    const cited = new Set()

    const addRefs = (v) => (Array.isArray(v) ? v : [v]).map(str).filter(Boolean).map(item => {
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

    const sections = (Array.isArray(o.sections) ? o.sections : [])
        .map(s => ({ heading: str(s && (s.heading || s.title)), rows: mkRows(s && s.rows) }))
        .filter(s => s.rows.length)
    if (Array.isArray(o.rows) && o.rows.length) sections.unshift({ heading: '', rows: mkRows(o.rows) })

    const cols = Math.min(4, Math.max(1, parseInt(o.galleryColumns, 10) || 2))
    return {
        title: str(o.title), kicker: str(o.kicker), subtitle: str(o.subtitle),
        caption: str(o.caption), galleryCaption: str(o.galleryCaption),
        images, cols: images.length > 1 ? cols : 1, sections,
        hasContent: images.length > 0 || sections.length > 0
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
