const express = require('express')
const router = express.Router()
const adminController = require('../controllers/adminController')
const { requireAdmin } = require('../middleware/authMiddleware')

router.use(requireAdmin)

router.get('/', adminController.dashboard)
router.post('/users/:id/password', adminController.updatePassword)

module.exports = router
