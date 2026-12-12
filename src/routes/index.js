const express = require('express')
const multer = require('multer')

const router = express.Router()

const indexcontroller = require('./../controllers/indexcontroller')
const articlecontroller = require('./../controllers/articlecontroller')
const editorcontroller = require('./../controllers/editorcontroller')
const mediacontroller = require('./../controllers/mediacontroller')

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 }
})

router.get(/^\/$|^\/(home)?$/, indexcontroller.home)
router.get(/^\/(credits)?$/, indexcontroller.aboutus)
router.get(/^\/(contacts)?$/, indexcontroller.contacts)

router.get('/wiki/new', articlecontroller.newForm)
router.get('/wiki/:slug/edit', articlecontroller.edit)
router.get('/wiki/:slug', articlecontroller.show)

router.post('/api/wiki', editorcontroller.create)
router.put('/api/wiki/:slug', editorcontroller.update)
router.delete('/api/wiki/:slug', editorcontroller.remove)
router.post('/api/wiki/preview', editorcontroller.preview)

router.get('/api/media', mediacontroller.list)
router.post('/api/media', upload.single('file'), mediacontroller.upload)
router.delete('/api/media/:id', mediacontroller.remove)

module.exports = router
