module.exports = {
  id: 'seed-lorem-ipsum',
  slug: 'lorem-ipsum',
  title: 'Lorem Ipsum',
  subtitle: 'Dolor sit amet, consectetur adipiscing elit',
  hatnote: 'Haec pagina demonstrat omnia genera elementorum.',
  status: 'published',
  createdAt: '2026-12-12T00:00:00.000Z',
  updatedAt: '2026-12-12T00:00:00.000Z',
  content: {
    blocks: [
      {
        id: 'blk-lorem-lead',
        type: 'paragraph',
        html: 'Lorem ipsum dolor sit amet, <strong>consectetur adipiscing elit</strong>. Integer posuere erat a ante venenatis dapibus posuere velit aliquet. <em>Cras mattis consectetur purus</em> sit amet fermentum.'
      },
      {
        id: 'blk-lorem-heading-1',
        type: 'heading',
        level: 2,
        text: 'Consectetur adipiscing',
        anchor: 'consectetur-adipiscing'
      },
      {
        id: 'blk-lorem-paragraph-1',
        type: 'paragraph',
        html: 'Maecenas sed diam eget risus varius blandit sit amet non magna. Donec ullamcorper nulla non metus auctor fringilla. <a href="/wiki/cbwa">Lorem ipsum dolor</a> sit amet, consectetur adipiscing elit.'
      },
      {
        id: 'blk-lorem-image',
        type: 'image',
        url: '/uploads/demo/demo-4.svg',
        alt: 'Lorem ipsum dolor sit amet',
        caption: 'Sed posuere consectetur est at lobortis.',
        align: 'right',
        size: 'medium'
      },
      {
        id: 'blk-lorem-gallery',
        type: 'gallery',
        columns: 3,
        items: [
          { id: 'blk-lorem-gallery-1', url: '/uploads/demo/demo-1.svg', alt: 'Lorem ipsum primum', caption: 'Dolor sit amet.' },
          { id: 'blk-lorem-gallery-2', url: '/uploads/demo/demo-2.svg', alt: 'Lorem ipsum secundum', caption: 'Consectetur adipiscing.' },
          { id: 'blk-lorem-gallery-3', url: '/uploads/demo/demo-3.svg', alt: 'Lorem ipsum tertium', caption: 'Integer posuere erat.' },
          { id: 'blk-lorem-gallery-4', url: '/uploads/demo/demo-5.svg', alt: 'Lorem ipsum quartum', caption: 'Cras mattis consectetur.' },
          { id: 'blk-lorem-gallery-5', url: '/uploads/demo/demo-6.svg', alt: 'Lorem ipsum quintum', caption: 'Donec ullamcorper nulla.' },
          { id: 'blk-lorem-gallery-6', url: '/uploads/demo/demo-4.svg', alt: 'Lorem ipsum sextum', caption: 'Maecenas sed diam.' }
        ]
      },
      {
        id: 'blk-lorem-quote',
        type: 'quote',
        html: 'Maecenas sed diam eget risus varius blandit sit amet non magna. Donec ullamcorper nulla non metus auctor fringilla.',
        source: 'Lorem ipsum dolor sit amet'
      },
      {
        id: 'blk-lorem-heading-2',
        type: 'heading',
        level: 3,
        text: 'Sed do eiusmod',
        anchor: 'sed-do-eiusmod'
      },
      {
        id: 'blk-lorem-list',
        type: 'list',
        ordered: false,
        items: [
          'Lorem ipsum dolor sit amet.',
          'Consectetur adipiscing elit.',
          'Integer posuere erat a ante.'
        ]
      },
      {
        id: 'blk-lorem-list-ordered',
        type: 'list',
        ordered: true,
        items: [
          'Dolor sit amet, consectetur adipiscing elit.',
          'Cras mattis consectetur purus sit amet fermentum.',
          'Donec ullamcorper nulla non metus auctor fringilla.'
        ]
      },
      {
        id: 'blk-lorem-columns',
        type: 'columns',
        items: [
          {
            id: 'blk-lorem-column-1',
            title: 'Lorem ipsum',
            html: 'Dolor sit amet, consectetur adipiscing elit. Integer posuere erat a ante venenatis dapibus posuere velit aliquet.'
          },
          {
            id: 'blk-lorem-column-2',
            title: 'Dolor sit amet',
            html: 'Cras mattis consectetur purus sit amet fermentum. Donec ullamcorper nulla non metus auctor fringilla.'
          },
          {
            id: 'blk-lorem-column-3',
            title: 'Consectetur elit',
            html: 'Maecenas sed diam eget risus varius blandit sit amet non magna. Sed posuere consectetur est at lobortis.'
          }
        ]
      },
      {
        id: 'blk-lorem-heading-3',
        type: 'heading',
        level: 4,
        text: 'Tempor incididunt',
        anchor: 'tempor-incididunt'
      },
      {
        id: 'blk-lorem-table',
        type: 'table',
        caption: 'Lorem ipsum dolor sit amet',
        headerRow: true,
        rowHeader: true,
        headers: ['Lorem', 'Ipsum', 'Dolor', 'Sit', 'Amet', 'Consectetur'],
        rows: [
          [
            { html: 'Lorem', colspan: 1, align: 'left' },
            { html: 'Ipsum', colspan: 1, align: 'center' },
            { html: '<img src="/uploads/demo/demo-1.svg" alt="Lorem ipsum" width="64">', colspan: 1, align: 'center' },
            { html: 'Dolor sit amet', colspan: 2, align: 'center' },
            { html: 'Consectetur', colspan: 1, align: 'left' }
          ],
          [
            { html: 'Dolor', colspan: 1, align: 'left' },
            { html: 'Sit', colspan: 1, align: 'center' },
            { html: '<img src="/uploads/demo/demo-2.svg" alt="Dolor sit amet" width="64">', colspan: 1, align: 'center' },
            { html: 'Amet consectetur', colspan: 2, align: 'center' },
            { html: 'Adipiscing', colspan: 1, align: 'left' }
          ],
          [
            { html: 'Amet', colspan: 1, align: 'left' },
            { html: 'Consectetur', colspan: 1, align: 'center' },
            { html: '<img src="/uploads/demo/demo-3.svg" alt="Consectetur adipiscing" width="64">', colspan: 1, align: 'center' },
            { html: 'Integer posuere erat', colspan: 2, align: 'center' },
            { html: 'Elit sed', colspan: 1, align: 'left' }
          ]
        ]
      },
      {
        id: 'blk-lorem-divider',
        type: 'divider'
      },
      {
        id: 'blk-lorem-closing',
        type: 'paragraph',
        html: 'Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.'
      }
    ]
  },
  infobox: {
    title: 'Lorem Ipsum',
    subtitle: 'Dolor sit amet',
    kicker: 'Consectetur',
    caption: 'Adipiscing elit, sed do eiusmod tempor.',
    images: [
      { id: 'inf-lorem-image-1', url: '/uploads/demo/demo-2.svg', alt: 'Lorem ipsum dolor', caption: 'Dolor sit amet.' },
      { id: 'inf-lorem-image-2', url: '/uploads/demo/demo-5.svg', alt: 'Consectetur adipiscing', caption: 'Integer posuere erat.' }
    ],
    galleryCaption: 'Ut enim ad minim veniam.',
    galleryColumns: 2,
    sections: [
      {
        id: 'inf-lorem-rows',
        type: 'rows',
        heading: 'Lorem ipsum',
        rows: [
          { label: 'Dolor', value: 'Sit amet' },
          { label: 'Consectetur', value: '<strong>Adipiscing</strong> elit' },
          { label: 'Integer', value: 'Posuere erat' }
        ]
      },
      {
        id: 'inf-lorem-columns',
        type: 'columns',
        heading: 'Sed do eiusmod',
        columns: [
          {
            id: 'inf-lorem-column-1',
            heading: 'Tempor',
            groups: [
              {
                id: 'inf-lorem-group-1',
                heading: 'Incididunt',
                items: [
                  {
                    id: 'inf-lorem-item-1',
                    text: 'Lorem ipsum',
                    icon: 'LI',
                    trailingIcon: '†',
                    children: [
                      { id: 'inf-lorem-item-1a', text: 'Dolor sit amet', icon: '', trailingIcon: '', children: [] }
                    ]
                  },
                  {
                    id: 'inf-lorem-item-2',
                    text: 'Consectetur adipiscing',
                    icon: '/uploads/demo/demo-1.svg',
                    trailingIcon: '/uploads/demo/demo-6.svg',
                    children: []
                  }
                ]
              }
            ]
          },
          {
            id: 'inf-lorem-column-2',
            heading: 'Magna',
            groups: [
              {
                id: 'inf-lorem-group-2',
                heading: 'Aliqua',
                items: [
                  { id: 'inf-lorem-item-3', text: 'Ut enim ad minim', icon: 'UE', trailingIcon: '', children: [] },
                  { id: 'inf-lorem-item-4', text: 'Veniam quis nostrud', icon: '', trailingIcon: '‡', children: [] }
                ]
              }
            ]
          },
          {
            id: 'inf-lorem-column-3',
            heading: 'Veniam',
            groups: [
              {
                id: 'inf-lorem-group-3',
                heading: 'Exercitation',
                items: [
                  { id: 'inf-lorem-item-5', text: 'Ullamco laboris', icon: 'UL', trailingIcon: '', children: [] }
                ]
              }
            ]
          }
        ]
      },
      {
        id: 'inf-lorem-heading',
        type: 'heading',
        text: 'Ut enim ad minim'
      }
    ]
  },
  categories: [
    { name: 'Lorem ipsum', slug: 'lorem-ipsum' },
    { name: 'Dolor sit amet', slug: 'dolor-sit-amet' },
    { name: 'Consectetur adipiscing', slug: 'consectetur-adipiscing' }
  ]
}
