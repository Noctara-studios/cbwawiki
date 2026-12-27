const { randomUUID } = require('crypto')
const dbservice = require('./../services/dbservice')
const { renderContent, parseInfobox, parseCategories } = require('./../services/articleRenderer')
const { toForm, fromForm, slugify } = require('./../services/articleForm')

const notfound = (res) => res.status(404).render('pages/404', { 'title': 'article not found' })

const showarticle = (res, slug, article) => {
    res.locals.layout = 'layouts/articles'
    res.render('pages/wiki/article', {
        'title': slug,
        'article': article,
        'view': {
            body: renderContent(article.content),
            infobox: parseInfobox(article.infobox),
            categories: parseCategories(article.categories)
        }
    })
}

const specificarticle = async (req, res) => {
    const { slug } = req.params
    const article = await dbservice.getarticle(slug)
    if (!article) return notfound(res)
    showarticle(res, slug, article)
}

const showeditor = (res, { slug = null, form = {}, error = null, code = 200 } = {}) =>
    res.status(code).render('pages/wiki/editor', {
        'title': slug ? `Editing ${form.title || slug}` : 'Add article',
        slug, form, error
    })

const problem = (article) => {
    if (!slugify(article.title)) return 'Add a title with at least one letter or number.'
    if (!article.content.blocks.length) return 'Write at least one section before saving.'
    return null
}

const addart = (req, res) => showeditor(res)

const addedart = async (req, res) => {
    const form = req.body || {}
    const base = slugify(form.title)
    const article = fromForm(form, null, base)

    const error = problem(article)
    if (error) return showeditor(res, { form, error, code: 400 })

    try {
        let slug = base
        for (let n = 2; await dbservice.slugtaken(slug); n++) slug = `${base}-${n}`
        const now = new Date().toISOString()
        await dbservice.addarticle({ id: randomUUID(), slug, ...article, createdAt: now, updatedAt: now })
        res.redirect(303, `/wiki/${encodeURIComponent(slug)}`)
    } catch (err) {
        console.error(err)
        showeditor(res, { form, error: 'The article could not be saved. Your text is still here, so try again.', code: 500 })
    }
}

const editarticle = async (req, res) => {
    const { slug } = req.params
    const article = await dbservice.getarticle(slug)
    if (!article) return notfound(res)
    showeditor(res, { slug, form: toForm(article) })
}

const savearticle = async (req, res) => {
    const { slug } = req.params
    const form = req.body || {}
    const original = await dbservice.getarticle(slug)
    if (!original) return notfound(res)

    const changes = fromForm(form, original, slug)
    const error = problem(changes)
    if (error) return showeditor(res, { slug, form, error, code: 400 })

    const now = new Date().toISOString()
    for (const key of ['updatedAt', 'updated_at']) if (key in original) changes[key] = now

    try {
        await dbservice.updatearticle(slug, changes)
        res.redirect(303, `/wiki/${encodeURIComponent(slug)}`)
    } catch (err) {
        console.error(err)
        showeditor(res, { slug, form, error: 'Your changes could not be saved. Your text is still here, so try again.', code: 500 })
    }
}

const previewarticle = async (req, res) => {
    const { slug } = req.params
    const form = req.body || {}
    const original = slug ? await dbservice.getarticle(slug) : null
    if (slug && !original) return notfound(res)

    const name = slug || slugify(form.title) || 'preview'
    const draft = fromForm(form, original, name)
    const now = new Date().toISOString()
    showarticle(res, name, {
        ...original,
        ...draft,
        title: draft.title || 'Untitled article',
        slug: name,
        updatedAt: now,
        updated_at: now
    })
}

module.exports = { specificarticle, editarticle, savearticle, previewarticle, addart, addedart }
