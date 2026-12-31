const express = require('express')
const router = express.Router()

const wikictrl = require('./../controllers/wikictrl')
const { requireAdmin } = require('./../middleware/authMiddleware')

router.get('/:slug', wikictrl.specificarticle)
router.get('/:slug/edit', requireAdmin, wikictrl.editarticle)
router.post('/:slug/edit', requireAdmin, wikictrl.savearticle)
router.post('/:slug/preview', requireAdmin, wikictrl.previewarticle)

module.exports = router
