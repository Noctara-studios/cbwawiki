// same shit with the article controller but its for the editor
const articleService = require('./../services/articleService')

const fail = (res, error) => {
  const status = error.status || 500
  if (status >= 500) console.error(error)
  res.status(status).json({ error: error.message || 'Server error' })
}

const create = async (req, res) => {
  try {
    const article = await articleService.createArticle(req.body)
    res.status(201).json({ article })
  } catch (error) {
    fail(res, error)
  }
}

const update = async (req, res) => {
  try {
    const article = await articleService.updateArticle(req.params.slug, req.body)

    if (!article) {
      return res.status(404).json({ error: 'Article not found.' })
    }

    res.json({ article })
  } catch (error) {
    fail(res, error)
  }
}

const remove = async (req, res) => {
  try {
    const removed = await articleService.deleteArticle(req.params.slug)

    if (!removed) {
      return res.status(404).json({ error: 'Article not found.' })
    }

    res.json({ ok: true })
  } catch (error) {
    fail(res, error)
  }
}

const preview = (req, res, next) => {
  try {
    const article = articleService.previewArticle(req.body)

    res.locals.bodyClass = 'cbwa-article-page'
    res.render('pages/article', {
      title: article.title,
      article,
      preview: true,
      layout: 'layouts/main'
    }, (error, html) => {
      if (error) return next(error)
      res.type('html').send(html)
    })
  } catch (error) {
    fail(res, error)
  }
}

module.exports = { create, update, remove, preview }
