const express = require('express')
const explayouts = require('express-ejs-layouts')
const path = require('path')
const { format, formatDistanceToNow } = require('date-fns')
const PORT = 3500
const server = express()

server.locals.format = format
server.locals.fdtn = formatDistanceToNow

server.set('view engine', 'ejs')
server.set('views', path.join(__dirname, 'views'))

server.use(explayouts)
server.set('layout', 'layouts/main')
server.use(express.urlencoded({ extended: true, limit: '2mb', parameterLimit: 5000 }))
server.use('/', express.static(path.join(__dirname, 'public')))
server.use('/', require('./routes/index'))



server.use('/wiki', express.static(path.join(__dirname, 'public')))
server.use('/wiki', require('./routes/wikirouter'))
server.use((req,res) =>{
    res.status(404)

    if(req.accepts('html')){
        res.render('pages/404', {'title':'error'})
    }
})

server.listen(PORT, () =>{console.log(`http://localhost:${PORT}`)})