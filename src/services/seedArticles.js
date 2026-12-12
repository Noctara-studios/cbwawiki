const demoArticle = require('./seedDemoArticle')

const seedArticles = [
  {
    id: 'seed-cbwa',
    slug: 'cbwa',
    title: 'CBWA',
    subtitle: 'From CBWAwiki',
    hatnote: 'This article is about skibidi.',
    status: 'published',
    createdAt: '2026-12-11T00:00:00.000Z',
    updatedAt: '2026-12-11T00:00:00.000Z',
    content: {
      blocks: [
        {
          id: 'blk-cbwa-lead-1',
          type: 'paragraph',
          html: '<strong>test</strong> <a href="/wiki/noctara-studios">Noctara Studios</a>. skibidi rizzler hawk tuah'
        },
        {
          id: 'blk-cbwa-lead-2',
          type: 'paragraph',
          html: 'i want to kms'
        },
        {
          id: 'blk-cbwa-history-heading',
          type: 'heading',
          level: 2,
          text: 'History',
          anchor: 'history'
        },
        {
          id: 'blk-cbwa-history-p',
          type: 'paragraph',
          html: 'shawty is like a melody in my head'
        },
        {
          id: 'blk-cbwa-content-heading',
          type: 'heading',
          level: 2,
          text: 'Content',
          anchor: 'content'
        },
        {
          id: 'blk-cbwa-content-p',
          type: 'paragraph',
          html: 'below list is for testing'
        },
        {
          id: 'blk-cbwa-content-list',
          type: 'list',
          ordered: false,
          items: ['test1', 'test2', 'test3']
        },
        {
          id: 'blk-cbwa-see-heading',
          type: 'heading',
          level: 2,
          text: 'see also',
          anchor: 'see-also'
        },
        {
          id: 'blk-cbwa-see-list',
          type: 'list',
          ordered: false,
          items: [
            '<a href="/wiki/noctara-studios">Noctara Studios</a>',
            '<a href="/credits">Credits</a>',
            '<a href="/contacts">Contact</a>'
          ]
        },
        {
          id: 'blk-cbwa-ref-heading',
          type: 'heading',
          level: 2,
          text: 'References',
          anchor: 'references'
        },
        {
          id: 'blk-cbwa-ref-list',
          type: 'list',
          ordered: true,
          items: [
            'Noctara Studios project archive, 2026.',
            'CBWA editorial guidelines, 2026.'
          ]
        }
      ]
    },
    infobox: {
      title: 'CBWA',
      subtitle: 'skibidi hawk tuah',
      kicker: '',
      caption: 'aptaptaptapt',
      images: [],
      galleryCaption: '',
      galleryColumns: 2,
      sections: [
        {
          id: 'inf-cbwa-overview',
          type: 'rows',
          heading: 'Overview',
          rows: [
            { label: 'Type', value: 'Community wiki' },
            { label: 'Founded', value: '2026' },
            { label: 'Founders', value: 'john pork<br>the rizzler' }
          ]
        },
        {
          id: 'inf-cbwa-publishing',
          type: 'rows',
          heading: 'Publishing',
          rows: [
            { label: 'Publisher', value: 'Noctara Studios' },
            { label: 'Language', value: 'English' },
            { label: 'Status', value: 'Active' }
          ]
        }
      ]
    },
    categories: [
      { name: 'Community wikis', slug: 'community-wikis' },
      { name: 'Noctara Studios', slug: 'noctara-studios' }
    ]
  },
  demoArticle
]

module.exports = seedArticles
