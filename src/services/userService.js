const bcrypt = require('bcryptjs')
const supabase = require('./supabase_init')

const BCRYPT_ROUNDS = 12
const PUBLIC_COLUMNS = 'id, username, role, session_version, created_at, updated_at'
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

const isMissingTable = (error) => {
  const code = error && error.code
  const message = String((error && error.message) || '')
  return code === 'PGRST205' || code === '42P01' || (/app_users/i.test(message) && /(schema cache|does not exist)/i.test(message))
}

const dbFailure = (error) => {
  if (isMissingTable(error)) {
    const setupError = new Error('Authentication tables are not set up. Run supabase/auth.sql in Supabase.')
    setupError.status = 503
    return setupError
  }

  const failure = new Error('Authentication service is unavailable.')
  failure.status = 502
  failure.cause = error
  return failure
}

const normalizeUsername = (value) => String(value ?? '').trim().toLowerCase()

const validatePassword = (password) => {
  const value = typeof password === 'string' ? password : ''

  if (!value) return 'Enter a new password.'
  if (value.length < 8) return 'Password must be at least 8 characters.'
  if (Buffer.byteLength(value, 'utf8') > 72) return 'Password must be 72 bytes or fewer.'

  return null
}

const findForLogin = async (username) => {
  const normalized = normalizeUsername(username)
  if (!normalized) return null

  const { data, error } = await supabase
    .from('app_users')
    .select(`${PUBLIC_COLUMNS}, password_hash`)
    .eq('username', normalized)
    .maybeSingle()

  if (error) throw dbFailure(error)
  return data || null
}

const findById = async (id) => {
  const value = String(id || '')
  if (!UUID_PATTERN.test(value)) return null

  const { data, error } = await supabase
    .from('app_users')
    .select(PUBLIC_COLUMNS)
    .eq('id', value)
    .maybeSingle()

  if (error) throw dbFailure(error)
  return data || null
}

const listUsers = async () => {
  const { data, error } = await supabase
    .from('app_users')
    .select(PUBLIC_COLUMNS)
    .order('role', { ascending: false })

  if (error) throw dbFailure(error)
  return Array.isArray(data) ? data : []
}

const authenticate = async (username, password) => {
  const user = await findForLogin(username)
  if (!user) return null

  let matches = false

  try {
    matches = await bcrypt.compare(typeof password === 'string' ? password : '', user.password_hash)
  } catch {
    return null
  }

  if (!matches) return null

  const { password_hash, ...account } = user
  return account
}

const setPassword = async (id, password) => {
  const validation = validatePassword(password)
  if (validation) {
    const invalid = new Error(validation)
    invalid.status = 400
    throw invalid
  }

  const current = await findById(id)
  if (!current) {
    const missing = new Error('Account not found.')
    missing.status = 404
    throw missing
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS)
  const nextVersion = (Number(current.session_version) || 0) + 1

  const { data, error } = await supabase
    .from('app_users')
    .update({
      password_hash: passwordHash,
      session_version: nextVersion,
      updated_at: new Date().toISOString()
    })
    .eq('id', current.id)
    .select(PUBLIC_COLUMNS)
    .maybeSingle()

  if (error) throw dbFailure(error)
  if (!data) {
    const missing = new Error('Account not found.')
    missing.status = 404
    throw missing
  }

  return data
}

module.exports = { normalizeUsername, validatePassword, authenticate, findById, listUsers, setPassword }
