const path = require('path')
const {createClient} = require('@supabase/supabase-js')
require('dotenv').config({path: path.resolve(__dirname, '..','..','.env')})
const url = process.env.SUPABASE_URL
const pubkey = process.env.SUPABASE_KEY
console.log(pubkey,url)
const supabase = createClient(url, pubkey)

module.exports = supabase