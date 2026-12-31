const userService = require('../services/userService')
const sessionService = require('../services/sessionService')

const MAX_FAILURES = 5
const WINDOW_MS = 15 * 60 * 1000
const loginAttempts = new Map()

const safeNext = (value) => {
  const next = typeof value === 'string' ? value.trim() : ''
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.includes('\\')) return '/'

  try {
    const resolved = new URL(next, 'http://cbwawiki.local')
    if (resolved.origin !== 'http://cbwawiki.local') return '/'
    if (resolved.pathname === '/login' || resolved.pathname === '/logout') return '/'
    return `${resolved.pathname}${resolved.search}${resolved.hash}`
  } catch {
    return '/'
  }
}

const attemptKey = (req, username) => `${req.ip || (req.socket && req.socket.remoteAddress) || 'unknown'}|${username}`

const activeAttempt = (key, now) => {
  const attempt = loginAttempts.get(key)
  if (!attempt) return null

  if (attempt.resetAt <= now) {
    loginAttempts.delete(key)
    return null
  }

  return attempt
}

const recordFailure = (key, now) => {
  const attempt = activeAttempt(key, now) || { count: 0, resetAt: now + WINDOW_MS }
  attempt.count += 1
  loginAttempts.set(key, attempt)

  if (loginAttempts.size > 1000) {
    for (const [storedKey, stored] of loginAttempts) {
      if (stored.resetAt <= now) loginAttempts.delete(storedKey)
    }
  }
}

const renderLogin = (res, { status = 200, username = '', error = '', notice = '', next = '/' } = {}) => {
  res.set('Cache-Control', 'no-store')
  return res.status(status).render('auth/login', {
    title: 'Sign in',
    layout: 'layouts/auth',
    username,
    error,
    notice,
    next
  })
}

const loginPage = (req, res) => {
  if (req.user) return res.redirect('/')

  const notice = req.query.notice === 'logged-out' ? 'You have been signed out.' : ''
  return renderLogin(res, { notice, next: safeNext(req.query.next) })
}

const login = async (req, res) => {
  if (req.user) return res.redirect('/')

  const body = req.body || {}
  const username = userService.normalizeUsername(body.username)
  const password = typeof body.password === 'string' ? body.password : ''
  const next = safeNext(body.next)

  if (!username || !password) {
    return renderLogin(res, { status: 400, username, next, error: 'Enter your username and password.' })
  }

  const now = Date.now()
  const key = attemptKey(req, username)
  const attempt = activeAttempt(key, now)

  if (attempt && attempt.count >= MAX_FAILURES) {
    return renderLogin(res, { status: 429, username, next, error: 'Too many attempts. Try again in a few minutes.' })
  }

  try {
    const user = await userService.authenticate(username, password)

    if (!user) {
      recordFailure(key, now)
      return renderLogin(res, { status: 401, username, next, error: 'Incorrect username or password.' })
    }

    loginAttempts.delete(key)
    sessionService.setSessionCookie(req, res, user)
    return res.redirect(303, next)
  } catch (error) {
    if (error.status === 503) {
      return renderLogin(res, { status: 503, username, next, error: error.message })
    }

    console.error('Sign-in failed:', error.cause || error)
    return renderLogin(res, { status: 502, username, next, error: 'Sign-in is temporarily unavailable. Try again later.' })
  }
}

const logout = (req, res) => {
  sessionService.clearSessionCookie(req, res)
  return res.redirect(303, '/login?notice=logged-out')
}

module.exports = { loginPage, login, logout }
