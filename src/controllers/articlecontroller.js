const dbservice = require('./../services/dbservice')
const adapter = require('./../services/articleAdapter')

const edit = async (req, res, next) => {
  try {
    const row = await dbservice.getarticle(req.params.slug)

    if (!row) {
      return res.status(404).render('pages/404', { title: 'Not found' })
    }

    res.render('pages/article-edit', {
      title: `Edit ${row.title}`,
      layout: 'layouts/editor',
      mode: 'edit',
      article: adapter.toEditorArticle(row)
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

module.exports = { edit, newForm }
