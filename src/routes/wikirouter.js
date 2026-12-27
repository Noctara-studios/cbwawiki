const express = require('express')
const router = express.Router()

const wikictrl = require('./../controllers/wikictrl')

router.get('/:slug', wikictrl.specificarticle)
router.get('/:slug/edit', wikictrl.editarticle)
router.post('/:slug/edit', wikictrl.savearticle)
router.post('/:slug/preview', wikictrl.previewarticle)

module.exports = router