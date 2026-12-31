const dbservice = require('./../services/dbservice')
const { DAILY_FEATURED_COUNT, pickDaily, sortAlphabetically } = require('./../services/featuredService')

const home = async (req, res) => {
  const rows = await dbservice.allarticles()
  const articles = (Array.isArray(rows) ? rows : []).filter((article) => article && article.slug)
  const featured = pickDaily(articles, { count: DAILY_FEATURED_COUNT })
  const allArticles = sortAlphabetically(articles)

  res.render('pages/index', {
    title: 'Featured',
    articles: featured,
    allArticles,
    featuredCount: DAILY_FEATURED_COUNT
  })
}

const aboutus = (req, res) => {
  res.render('pages/credits', { title: 'Credits' })
}

const contacts = (req, res) => {
  res.render('pages/contacts', { title: 'Contacts' })
}

module.exports = { home, aboutus, contacts }