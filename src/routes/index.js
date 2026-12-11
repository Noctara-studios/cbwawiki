const express = require('express')
const path = require('path')
const router = express.Router()
const indexcontroller = require('./../controllers/indexcontroller')

router.get(/^\/$|^\/(home)?$/, indexcontroller.home)
router.get(/^\/(credits)?$/, indexcontroller.aboutus)
router.get(/^\/(contacts)?$/, indexcontroller.contacts)
module.exports = router