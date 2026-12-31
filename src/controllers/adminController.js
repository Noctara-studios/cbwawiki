const userService = require('../services/userService')
const sessionService = require('../services/sessionService')

const renderDashboard = async (req, res, { status = 200, error = '', notice = '' } = {}) => {
  let users = []
  let finalStatus = status
  let finalError = error

  try {
    users = await userService.listUsers()
  } catch (dbError) {
    console.error('Could not load accounts:', dbError.cause || dbError)

    if (!finalError) {
      finalError = dbError.status === 503 ? dbError.message : 'Could not load accounts. Try again later.'
      finalStatus = dbError.status || 502
    }
  }

  res.set('Cache-Control', 'no-store')
  return res.status(finalStatus).render('admin/dashboard', {
    title: 'Admin dashboard',
    users,
    error: finalError,
    notice: finalError ? '' : notice
  })
}

const dashboard = async (req, res) => {
  const notice = req.query.status === 'updated' ? 'Password updated successfully.' : ''
  return renderDashboard(req, res, { notice })
}

const updatePassword = async (req, res) => {
  const body = req.body || {}
  const password = typeof body.password === 'string' ? body.password : ''
  const confirmation = typeof body.confirm_password === 'string' ? body.confirm_password : ''
  const validation = userService.validatePassword(password)

  if (validation) {
    return renderDashboard(req, res, { status: 400, error: validation })
  }

  if (password !== confirmation) {
    return renderDashboard(req, res, { status: 400, error: 'Passwords do not match.' })
  }

  try {
    const updated = await userService.setPassword(req.params.id, password)

    if (req.user && updated.id === req.user.id) {
      sessionService.setSessionCookie(req, res, updated)
    }

    return res.redirect(303, '/admin?status=updated')
  } catch (error) {
    if (error.status === 400 || error.status === 404) {
      return renderDashboard(req, res, { status: error.status, error: error.message })
    }

    if (error.status === 503) {
      return renderDashboard(req, res, { status: 503, error: error.message })
    }

    console.error('Password update failed:', error.cause || error)
    return renderDashboard(req, res, { status: 502, error: 'Could not update the password. Try again later.' })
  }
}

module.exports = { dashboard, updatePassword }
