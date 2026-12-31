const express = require('express')
const explayouts = require('express-ejs-layouts')
const path = require('path')
require('dotenv').config({ path: path.join(__dirname, '..', '.env') })
const { format, formatDistanceToNow } = require('date-fns')
const { attachUser, requireAuth } = require('./middleware/authMiddleware')
const PORT = Number(process.env.PORT) || 3500
const server = express()

server.locals.format = format
server.locals.fdtn = formatDistanceToNow

server.set('view engine', 'ejs')
server.set('views', path.join(__dirname, 'views'))

server.use(explayouts)
server.set('layout', 'layouts/main')
server.use(express.urlencoded({ extended: true, limit: '2mb', parameterLimit: 5000 }))
server.use(express.json({ limit: '5mb' }))

server.use('/css', express.static(path.join(__dirname, 'public', 'css')))
server.use(attachUser)
server.use('/', require('./routes/auth'))
server.use(requireAuth)
server.use('/', express.static(path.join(__dirname, 'public')))
server.use('/', require('./routes/index'))
server.use('/admin', require('./routes/admin'))

server.use('/wiki', express.static(path.join(__dirname, 'public')))
server.use('/wiki', require('./routes/wikirouter'))
server.use((req, res) => {
  res.status(404)

  if (req.path.startsWith('/api/') || !req.accepts('html')) {
    return res.json({ error: 'Not found.' })
  }

  res.render('pages/404', { title: 'Page not found' })
})

server.listen(PORT, () =>{console.log(`http://localhost:${PORT}`)})
