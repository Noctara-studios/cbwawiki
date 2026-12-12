const home = (req, res) => {
  res.render('pages/index', { title: 'Home' })
}

const aboutus = (req, res) => {
  res.render('pages/credits', { title: 'About us' })
}

const contacts = (req, res) => {
  res.render('pages/contacts', { title: 'Contacts' })
}

module.exports = { home, aboutus, contacts }
