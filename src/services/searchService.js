const normalize = (value) => {
  return String(value ?? '')
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
}

const cleanQuery = (value) => normalize(value).trim().replace(/\s+/g, ' ').slice(0, 80)

const tokenize = (value) => cleanQuery(value).split(' ').filter(Boolean)

const searchableText = (article) => {
  return [
    article?.title,
    article?.slug,
    String(article?.slug || '').replace(/[-_]+/g, ' '),
    article?.subtitle,
    article?.hatnote,
    article?.author
  ].map(normalize).join(' ')
}

const scoreArticle = (article, tokens) => {
  const title = normalize(article?.title)
  const slug = normalize(article?.slug)
  const haystack = searchableText(article)
  let score = 0

  for (const token of tokens) {
    if (!haystack.includes(token)) return null
    if (title === token) score += 120
    else if (title.startsWith(token)) score += 80
    else if (title.includes(token)) score += 60
    if (slug === token) score += 70
    else if (slug.startsWith(token)) score += 40
    else if (slug.includes(token)) score += 25
    if (normalize(article?.author).includes(token)) score += 12
    if (normalize(article?.hatnote).includes(token)) score += 8
  }

  return score
}

const searchArticles = (articles, query, options = {}) => {
  const limit = Number.isInteger(options.limit) ? options.limit : 20
  const tokens = tokenize(query)
  if (!tokens.length) return []

  return (Array.isArray(articles) ? articles : [])
    .map((article) => {
      const score = scoreArticle(article, tokens)
      return score === null ? null : { article, score }
    })
    .filter(Boolean)
    .sort((left, right) => {
      if (right.score !== left.score) return right.score - left.score
      return String(left.article?.title || '').localeCompare(String(right.article?.title || ''), 'en', { sensitivity: 'base', numeric: true })
    })
    .slice(0, Math.max(0, limit))
    .map((entry) => entry.article)
}

module.exports = {
  cleanQuery,
  searchArticles,
  tokenize
}
