const dbservice = require('./../services/dbservice')
const adapter = require('./../services/articleAdapter')
const { renderContent, parseInfobox, parseCategories } = require('./../services/articleRenderer')

const fail = (res, error) => {
  const status = error.status || 500
  if (status >= 500) console.error(error)
  res.status(status).json({ error: error.message || 'Server error' })
}

const create = async (req, res) => {
  try {
    const row = adapter.rowFromPayload(req.body || {}, null)
    const base = adapter.slugify(row.title) || 'article'
    let slug = base
    let counter = 2

    while (await dbservice.slugtaken(slug)) {
      slug = `${base}-${counter++}`
    }

    row.slug = slug
    await dbservice.addarticle(row)
    res.status(201).json({ article: adapter.toEditorArticle(row) })
  } catch (error) {
    fail(res, error)
  }
}

const update = async (req, res) => {
  try {
    const slug = req.params.slug
    const existing = await dbservice.getarticle(slug)

    if (!existing) {
      return res.status(404).json({ error: 'Article not found.' })
    }

    const row = adapter.rowFromPayload(req.body || {}, existing)
    const updated = await dbservice.updatearticle(slug, {
      title: row.title,
      subtitle: row.subtitle,
      hatnote: row.hatnote,
      status: row.status,
      content: row.content,
      infobox: row.infobox,
      categories: row.categories,
      updated_at: row.updated_at
    })

    res.json({ article: adapter.toEditorArticle(updated) })
  } catch (error) {
    fail(res, error)
  }
}

const remove = async (req, res) => {
  try {
    const removed = await dbservice.deletearticle(req.params.slug)

    if (!removed) {
      return res.status(404).json({ error: 'Article not found.' })
    }

    res.json({ ok: true })
  } catch (error) {
    fail(res, error)
  }
}

const preview = async (req, res, next) => {
  try {
    const original = res.locals.articleSlug
      ? await dbservice.getarticle(res.locals.articleSlug)
      : null
    const row = adapter.rowFromPayload(req.body || {}, original, { preview: true })
    const article = { ...row, slug: row.slug || 'preview' }
    const view = {
      body: renderContent(article.content),
      infobox: parseInfobox(article.infobox),
      categories: parseCategories(article.categories)
    }

    res.locals.layout = 'layouts/articles'
    res.render('pages/wiki/article', {
      title: article.title,
      article,
      view
    }, (error, html) => {
      if (error) return next(error)
      res.type('html').send(html)
    })
  } catch (error) {
    fail(res, error)
  }
}

module.exports = { create, update, remove, preview }
