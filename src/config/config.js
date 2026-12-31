const cloudinary = require('cloudinary').v2

const REQUIRED = ['CLOUDINARY_NAME', 'CLOUDINARY_KEY', 'CLOUDINARY_SECRET']

const getCloudinary = () => {
  const missing = REQUIRED.filter((name) => !process.env[name])

  if (missing.length) {
    const error = new Error(`Image storage is not configured. Missing: ${missing.join(', ')}`)
    error.status = 500
    throw error
  }

  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_NAME,
    api_key: process.env.CLOUDINARY_KEY,
    api_secret: process.env.CLOUDINARY_SECRET,
    secure: true
  })

  return cloudinary
}

module.exports = { getCloudinary }
