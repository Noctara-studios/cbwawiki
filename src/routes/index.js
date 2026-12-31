const express = require('express')
const multer = require('multer')
const router = express.Router()
const indexcontroller = require('./../controllers/indexcontroller')
const wikictrl = require('./../controllers/wikictrl')
const articlecontroller = require('./../controllers/articlecontroller')
const editorcontroller = require('./../controllers/editorcontroller')
const mediacontroller = require('./../controllers/mediacontroller')
const searchcontroller = require('./../controllers/searchcontroller')
const { requireAdmin } = require('./../middleware/authMiddleware')
const { uploadErrorHandler } = require('./../middleware/errorHandler')

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 }
})

router.get(/^\/$|^\/(home)?$/, indexcontroller.home)
router.get(/^\/(credits)?$/, indexcontroller.aboutus)
router.get(/^\/(contacts)?$/, indexcontroller.contacts)
router.get('/search', searchcontroller.page)
router.get('/api/search', searchcontroller.suggest)

router.get('/add', requireAdmin, articlecontroller.newForm)
router.get('/wiki/new', requireAdmin, articlecontroller.newForm)
router.get('/wiki/:slug/edit', requireAdmin, articlecontroller.edit)

router.post('/added', requireAdmin, wikictrl.addedart)
router.post('/preview', requireAdmin, wikictrl.previewarticle)

router.post('/api/wiki', requireAdmin, editorcontroller.create)
router.put('/api/wiki/:slug', requireAdmin, editorcontroller.update)
router.delete('/api/wiki/:slug', requireAdmin, editorcontroller.remove)
router.post('/api/wiki/preview', requireAdmin, editorcontroller.preview)

router.get('/api/media', requireAdmin, mediacontroller.list)
router.post('/api/media', requireAdmin, upload.single('file'), mediacontroller.upload, uploadErrorHandler)
router.delete('/api/media/:id', requireAdmin, mediacontroller.remove)

module.exports = router
