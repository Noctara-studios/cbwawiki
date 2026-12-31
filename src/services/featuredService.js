const DAILY_FEATURED_COUNT = 4

const dayKey = (date = new Date()) => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const hashSeed = (value) => {
  let hash = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

const mulberry32 = (seed) => {
  let value = seed >>> 0
  return () => {
    value += 0x6d2b79f5
    let t = value
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const sortBySlug = (articles) => {
  return [...articles].sort((left, right) => String(left.slug || '').localeCompare(String(right.slug || '')))
}

const pickDaily = (articles, options = {}, legacyDate) => {
  let count = DAILY_FEATURED_COUNT
  let key

  if (Number.isInteger(options)) {
    count = options
    key = dayKey(legacyDate)
  } else {
    count = Number.isInteger(options.count) ? options.count : DAILY_FEATURED_COUNT
    key = options.dayKey || dayKey(options.date)
  }

  const eligible = sortBySlug((Array.isArray(articles) ? articles : []).filter((article) => article && article.slug))
  const random = mulberry32(hashSeed(key))

  for (let index = eligible.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1))
    const temp = eligible[index]
    eligible[index] = eligible[swapIndex]
    eligible[swapIndex] = temp
  }

  return eligible.slice(0, Math.max(0, count))
}

const sortAlphabetically = (articles) => {
  const collator = new Intl.Collator('en', { sensitivity: 'base', numeric: true })
  return [...(Array.isArray(articles) ? articles : [])].sort((left, right) => {
    const titleOrder = collator.compare(String(left.title || left.slug || ''), String(right.title || right.slug || ''))
    if (titleOrder !== 0) return titleOrder
    return String(left.slug || '').localeCompare(String(right.slug || ''))
  })
}

module.exports = {
  DAILY_FEATURED_COUNT,
  dayKey,
  pickDaily,
  sortAlphabetically
}
