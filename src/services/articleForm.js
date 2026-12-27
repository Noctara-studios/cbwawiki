
const { parseJson, contentBlocks } = require('./articleRenderer')

const text = (v) => String(v ?? '').trim()
const list = (v) => Object.values(v || {})
const lines = (v) => text(v).split(/\r?\n/).map(text).filter(Boolean)
const many = (v) => (Array.isArray(v) ? v : [v]).map(text).filter(Boolean)
const object = (v) => {
    const o = parseJson(v, {})
    return o && typeof o === 'object' && !Array.isArray(o) ? o : {}
}
const slugify = (v) => text(v).toLowerCase().normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')

const BLOCK_KEYS = ['main', 'title', 'heading', 'type', 'description', 'text', 'body',
    'refferences', 'references', 'reference', 'ref']

const imageList = (info) => Array.isArray(info.images) ? info.images : (info.image ? [info.image] : [])
const imageUrl = (i) => typeof i === 'string' ? i : text(i && (i.url || i.src || (i.file && i.file.url)))

const sectionList = (info) => {
    const sections = Array.isArray(info.sections) ? info.sections : []
    return Array.isArray(info.rows) && info.rows.length
        ? [{ heading: '', rows: info.rows }, ...sections]
        : sections
}

const categoryList = (raw) => {
    const v = parseJson(raw, [])
    return (Array.isArray(v) ? v : [])
        .map(c => typeof c === 'string'
            ? { name: text(c), slug: slugify(c) }
            : { ...c, name: text(c && (c.name || c.title || c.slug)) })
        .filter(c => c.name)
}

function toForm(article) {
    const info = object(article.infobox)
    return {
        title: text(article.title),
        subtitle: text(article.subtitle),
        hatnote: text(article.hatnote),
        status: text(article.status).toLowerCase() === 'draft' ? 'draft' : 'published',
        categories: categoryList(article.categories).map(c => c.name).join(', '),
        blocks: contentBlocks(article.content).map((b, origin) => b && typeof b === 'object' && {
            origin: String(origin),
            main: text(b.main ?? b.title ?? b.heading),
            type: text(b.type).toLowerCase() || 'regular',
            description: String(b.description ?? b.text ?? b.body ?? ''),
            refferences: many(b.refferences ?? b.references ?? b.reference ?? b.ref).join('\n')
        }).filter(Boolean),
        infobox: {
            title: text(info.title) === text(article.title) ? '' : text(info.title),
            kicker: text(info.kicker),
            subtitle: text(info.subtitle),
            caption: text(info.caption),
            galleryCaption: text(info.galleryCaption),
            galleryColumns: String(info.galleryColumns || 2),
            images: imageList(info).map(imageUrl).filter(Boolean).join('\n'),
            sections: sectionList(info).map(s => ({
                id: text(s && s.id),
                type: text(s && s.type),
                heading: text(s && (s.heading || s.title)),
                rows: (Array.isArray(s && s.rows) ? s.rows : []).map(r => ({
                    label: text(r && r.label),
                    value: (Array.isArray(r && r.value) ? r.value.join('\n') : String((r && r.value) ?? ''))
                        .replace(/<br\s*\/?>\r?\n?/gi, '\n')
                }))
            }))
        }
    }
}

function fromForm(form, original, base) {
    const title = text(form.title)
    const oldBlocks = original ? contentBlocks(original.content) : []
    const oldInfo = original ? object(original.infobox) : {}
    const oldImages = imageList(oldInfo)
    const oldCategories = original ? categoryList(original.categories) : []

    const blocks = list(form.blocks).map(b => {
        const kept = { ...oldBlocks[Number(text(b.origin) || -1)] }
        BLOCK_KEYS.forEach(k => delete kept[k])
        const block = {
            ...kept,
            main: text(b.main),
            type: text(b.type).toLowerCase().replace(/[^a-z0-9_-]/g, '') || 'regular',
            description: text(b.description).replace(/\r\n/g, '\n')
        }
        const refs = lines(b.refferences)
        if (refs.length) block.refferences = refs.length === 1 ? refs[0] : refs
        return block
    }).filter(b => b.main || b.description || b.refferences)

    const info = form.infobox || {}
    const sections = list(info.sections).map((s, i) => ({
        id: text(s.id) || `inf-${base}-${i + 1}`,
        type: text(s.type) || 'rows',
        heading: text(s.heading),
        rows: list(s.rows)
            .map(r => ({ label: text(r.label), value: lines(r.value).join('<br />') }))
            .filter(r => r.label || r.value)
    })).filter(s => s.rows.length)

    const infobox = {
        ...oldInfo,
        title: text(info.title) || title,
        subtitle: text(info.subtitle),
        kicker: text(info.kicker),
        caption: text(info.caption),
        images: lines(info.images).map(url => oldImages.find(i => imageUrl(i) === url) ?? url),
        galleryCaption: text(info.galleryCaption),
        galleryColumns: Number(info.galleryColumns) || 2,
        sections
    }
    delete infobox.image
    delete infobox.rows

    const categories = text(form.categories).split(',').map(text).filter(Boolean)
        .map(name => oldCategories.find(c => c.name === name) ?? { name, slug: slugify(name) })

    return {
        title,
        subtitle: text(form.subtitle),
        hatnote: text(form.hatnote),
        status: form.status === 'draft' ? 'draft' : 'published',
        content: { blocks },
        infobox,
        categories
    }
}

module.exports = { toForm, fromForm, slugify }
