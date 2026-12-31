const sessionService = require('../services/sessionService')
const userService = require('../services/userService')

const wantsJson = (req) => req.path.startsWith('/api/') || String(req.get('accept') || '').includes('application/json')

const DEV_USER = Object.freeze({
  id: '00000000-0000-4000-8000-000000000000',
  username: 'dev-admin',
  role: 'admin',
  session_version: 1
})
let bypassWarningShown = false
const bypassEnabled = () => process.env.AUTH_BYPASS === 'true' && process.env.NODE_ENV !== 'production'

const attachUser = async (req, res, next) => {
  res.locals.currentUser = null
  res.locals.isAdmin = false

  if (bypassEnabled()) {
    if (!bypassWarningShown) {
      bypassWarningShown = true
      console.warn('AUTH_BYPASS is enabled: every request is signed in as dev-admin. Unset AUTH_BYPASS to restore login.')
    }

    req.user = DEV_USER
    res.locals.currentUser = DEV_USER
    res.locals.isAdmin = true
    return next()
  }

  const token = sessionService.readSessionToken(req)
  if (!token) return next()

  try {
    const payload = sessionService.verifySessionToken(token)
    if (!payload) {
      sessionService.clearSessionCookie(req, res)
      return next()
    }

    const user = await userService.findById(payload.uid)
    if (!user || Number(user.session_version) !== Number(payload.sv)) {
      sessionService.clearSessionCookie(req, res)
      return next()
    }

    req.user = user
    res.locals.currentUser = user
    res.locals.isAdmin = user.role === 'admin'
    return next()
  } catch (error) {
    console.error('Session lookup failed:', error.cause || error)
    sessionService.clearSessionCookie(req, res)
    return next()
  }
}

const requireAuth = (req, res, next) => {
  if (req.user) return next()

  if (wantsJson(req)) {
    return res.status(401).json({ error: 'Authentication required.' })
  }

  const target = req.method === 'GET' && req.originalUrl ? req.originalUrl : ''
  const nextUrl = target && target !== '/' && !target.startsWith('/login') ? `?next=${encodeURIComponent(target)}` : ''
  return res.redirect(302, `/login${nextUrl}`)
}

const requireAdmin = (req, res, next) => {
  if (!req.user) return requireAuth(req, res, next)
  if (req.user.role === 'admin') return next()

  if (wantsJson(req)) {
    return res.status(403).json({ error: 'Administrator access required.' })
  }

  return res.status(403).render('pages/403', { title: 'Access denied' })
}

module.exports = { attachUser, requireAuth, requireAdmin }
