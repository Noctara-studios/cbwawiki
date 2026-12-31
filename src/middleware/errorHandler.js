const multer = require('multer')

// Turns multer failures (such as an oversized file) into the JSON the editor expects
const uploadErrorHandler = (error, req, res, next) => {
  if (!(error instanceof multer.MulterError)) return next(error)

  const message = error.code === 'LIMIT_FILE_SIZE'
    ? 'Images must be smaller than 8 MB.'
    : error.message

  res.status(400).json({ error: message })
}

module.exports = { uploadErrorHandler }
