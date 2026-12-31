const supabase = require('./supabase_init')
const path = require('path')


const getarticle = async (slug)=>{
    const {data, error} = await supabase
        .from('articles')
        .select('*')
        .eq('slug', slug)
        .single()
    if(error){
        if (error.code !== 'PGRST116') console.error(error)
        return null
    }
    return data
}

const allarticles = async()=>{
    const {data,error} = await supabase
        .from('articles')
        .select('*')
    if (error) throw error
    return data || []
}

const slugtaken = async (slug) => {
    const {data, error} = await supabase
        .from('articles')
        .select('slug')
        .eq('slug', slug)
        .limit(1)
    if (error) throw error
    return data.length > 0
}

const addarticle = async (article) => {
    const insert = (row) => supabase.from('articles').insert(row)
    let {error} = await insert(article)
    if (error && error.code === 'PGRST204' && /createdAt|updatedAt/.test(error.message)) {
        const {createdAt, updatedAt, ...row} = article
        ;({error} = await insert(row))
    }
    if (error) throw error
}

const updatearticle = async (slug, changes) => {
    const {data, error} = await supabase
        .from('articles')
        .update(changes)
        .eq('slug', slug)
        .select('*')
    if (error) throw error
    if (!data.length) throw new Error('No row was updated. Check the UPDATE policy on the articles table.')
    return data[0]
}

const deletearticle = async (slug) => {
    const {data, error} = await supabase
        .from('articles')
        .delete()
        .eq('slug', slug)
        .select('slug')
    if (error) throw error
    return data.length > 0
}

module.exports = {getarticle, allarticles, slugtaken, addarticle, updatearticle, deletearticle}
