const express = require('express')
const explayouts = require('express-ejs-layouts')
const path = require('path')

const PORT = 3500
const server = express()

server.set('view engine', 'ejs')
server.set('views', path.join(__dirname, 'views'))

server.use(explayouts)
server.set('layout', 'layouts/main')

server.use(express.json({ limit: '10mb' }))
server.use(express.urlencoded({ extended: true, limit: '10mb' }))
server.use('/', express.static(path.join(__dirname, 'public')))
server.use('/', require('./routes/index'))

server.use((req, res) => {
  res.status(404)

  if (req.path.startsWith('/api/')) {
    return res.json({ error: 'Not found' })
  }

  if (req.accepts('html')) {
    return res.render('pages/404', { title: 'error' })
  }

  res.json({ error: 'Not found' })
})

server.use((error, req, res, next) => {
  let status = error.status || 500
  let message = error.message || 'Server error'

  if (error.code === 'LIMIT_FILE_SIZE') {
    status = 400
    message = 'Images must be smaller than 8 MB.'
  }

  if (status >= 500) console.error(error)

  if (req.path.startsWith('/api/')) {
    return res.status(status).json({ error: message })
  }

  res.status(status).send(message)
})

server.listen(PORT, () => {
  console.log(`http://localhost:${PORT}`)
})
