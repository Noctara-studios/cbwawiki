//this file controls the articles and puts a link to the article by its slug
const articleService = require('./../services/articleService')

const show = async (req, res, next) => {
  try {
    const article = await articleService.getArticleBySlug(req.params.slug)

    if (!article) {
      return res.status(404).render('pages/404', { title: 'Not found' })
    }

    res.locals.bodyClass = 'cbwa-article-page'
    res.render('pages/article', { title: article.title, article })
  } catch (error) {
    next(error)
  }
}

const edit = async (req, res, next) => {
  try {
    const article = await articleService.getArticleBySlug(req.params.slug, { includeDrafts: true })

    if (!article) {
      return res.status(404).render('pages/404', { title: 'Not found' })
    }

    res.render('pages/article-edit', {
      title: `Edit ${article.title}`,
      layout: 'layouts/editor',
      mode: 'edit',
      article
    })
  } catch (error) {
    next(error)
  }
}

const newForm = (req, res) => {
  const article = {
    id: '',
    slug: '',
    title: '',
    subtitle: 'From CBWAwiki, the free encyclopedia',
    hatnote: '',
    status: 'draft',
    content: {
      blocks: [
        {
          id: 'blk-new-paragraph',
          type: 'paragraph',
          html: ''
        }
      ]
    },
    infobox: null,
    categories: []
  }

  res.render('pages/article-edit', {
    title: 'New article',
    layout: 'layouts/editor',
    mode: 'create',
    article
  })
}

module.exports = { show, edit, newForm }
