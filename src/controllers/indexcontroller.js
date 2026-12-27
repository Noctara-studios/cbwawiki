const express = require('express')
const dbservice = require('./../services/dbservice')
const path =require('path')

const home = async (req,res) =>{
    const articles = await dbservice.allarticles()
    res.render('pages/index', {'title' :'Home', 'articles' : articles})
}
const aboutus = (req,res) =>{
    res.render('pages/about', {'title':'About us'})
}
const contacts = (req,res) =>{
    res.render('pages/contacts', {'title':'Contacts'})
}

module.exports = {home, aboutus, contacts}