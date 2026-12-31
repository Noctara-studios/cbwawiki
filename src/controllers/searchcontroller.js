const dbservice = require('./../services/dbservice')
const { cleanQuery, searchArticles } = require('./../services/searchService')

const toResult = (article) => ({
  title: article.title || article.slug || 'Untitled article',
  slug: article.slug || '',
  author: article.author || 'CBWAwiki contributors'
})

const suggest = async (req, res) => {
  const query = cleanQuery(req.query.q)
  if (!query) return res.json({ query: '', results: [] })

  const articles = await dbservice.allarticles()
  const results = searchArticles(articles, query, { limit: 8 }).map(toResult)
  res.json({ query, results })
}

const page = async (req, res) => {
  const query = cleanQuery(req.query.q)
  const articles = query ? await dbservice.allarticles() : []
  const results = query ? searchArticles(articles, query, { limit: 50 }) : []

  res.render('pages/search', {
    title: query ? `Search: ${query}` : 'Search',
    query,
    results
  })
}

module.exports = { page, suggest }
