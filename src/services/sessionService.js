const crypto = require('crypto')

const COOKIE_NAME = 'cbwa_session'
const MAX_AGE_SECONDS = 7 * 24 * 60 * 60

let temporarySecret = null

const getSecret = () => {
  const configured = process.env.SESSION_SECRET
  if (configured) return configured

  if (!temporarySecret) {
    temporarySecret = crypto.randomBytes(32).toString('hex')
    console.warn('SESSION_SECRET is not set; using a temporary secret for this process.')
  }

  return temporarySecret
}

const sign = (body) => crypto.createHmac('sha256', getSecret()).update(body).digest('base64url')

const createSessionToken = (user, { now = Date.now() } = {}) => {
  const issuedAt = Math.floor(now / 1000)
  const payload = {
    uid: user.id,
    sv: Number(user.session_version) || 1,
    iat: issuedAt,
    exp: issuedAt + MAX_AGE_SECONDS
  }
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url')
  return `${body}.${sign(body)}`
}

const verifySessionToken = (token) => {
  if (typeof token !== 'string') return null

  const parts = token.split('.')
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null

  const [body, signature] = parts
  const expected = sign(body)
  const actualBuffer = Buffer.from(signature)
  const expectedBuffer = Buffer.from(expected)

  if (actualBuffer.length !== expectedBuffer.length || !crypto.timingSafeEqual(actualBuffer, expectedBuffer)) {
    return null
  }

  let payload

  try {
    payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'))
  } catch {
    return null
  }

  const now = Math.floor(Date.now() / 1000)
  if (!payload || typeof payload !== 'object') return null
  if (typeof payload.uid !== 'string' || !payload.uid) return null
  if (!Number.isInteger(payload.sv) || payload.sv < 1) return null
  if (!Number.isFinite(payload.exp) || payload.exp <= now) return null

  return payload
}

const parseCookies = (header) => {
  const cookies = {}
  if (!header) return cookies

  for (const part of String(header).split(';')) {
    const index = part.indexOf('=')
    if (index === -1) continue

    const name = part.slice(0, index).trim()
    const raw = part.slice(index + 1).trim()
    if (!name) continue

    try {
      cookies[name] = decodeURIComponent(raw)
    } catch {
      cookies[name] = raw
    }
  }

  return cookies
}

const readSessionToken = (req) => parseCookies(req.headers.cookie || '')[COOKIE_NAME] || null

const cookieSecure = (req) => process.env.COOKIE_SECURE === 'true' || Boolean(req.secure)

const setSessionCookie = (req, res, user) => {
  res.cookie(COOKIE_NAME, createSessionToken(user), {
    httpOnly: true,
    sameSite: 'lax',
    secure: cookieSecure(req),
    path: '/',
    maxAge: MAX_AGE_SECONDS * 1000
  })
}

const clearSessionCookie = (req, res) => {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: cookieSecure(req),
    path: '/'
  })
}

module.exports = { createSessionToken, verifySessionToken, readSessionToken, setSessionCookie, clearSessionCookie }
