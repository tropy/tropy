import { tropy } from './ns.js'

export const ctx = {
  get item () {
    return {
      '@version': 1.1,
      '@vocab': tropy.BASE,

      template: {
        '@type': '@id'
      },

      photo: {
        '@id': tropy.photo,
        '@container': '@list'
      },

      ...ctx.photo,
      ...ctx.selection
    }
  },

  get note () {
    return {}
  },

  get photo () {
    return {
      note: {
        '@id': tropy.note,
        '@container': '@list'
      },
      selection: {
        '@id': tropy.selection,
        '@container': '@list'
      }
    }
  },

  get selection () {
    return {
      note: {
        '@id': tropy.note,
        '@container': '@list'
      },
      polygon: {
        '@id': tropy.polygon,
        '@type': '@json'
      }
    }
  }
}

export const props = {
  item: [
    'template'
  ],

  image: [
    'angle',
    'brightness',
    'contrast',
    'height',
    'hue',
    'mirror',
    'negative',
    'saturation',
    'sharpen',
    'width'
  ],

  photo: [
    'checksum',
    'color',
    'density',
    'filename',
    'mimetype',
    'orientation',
    'page',
    'path',
    'protocol',
    'size',
    'template'
  ],

  selection: [
    'polygon',
    'template',
    'x',
    'y'
  ],

  note: [
  ],

  get all () {
    return [
      ...props.item,
      ...props.image,
      ...props.photo,
      ...props.selection,
      ...props.note
    ]
  }
}

export const builtins = {
  item: [
    tropy.list,
    tropy.photo,
    tropy.tag,
    ...props.item.map(prop => tropy[prop])
  ],
  photo: [
    tropy.note,
    tropy.selection,
    tropy.transcription,
    ...props.photo.map(prop => tropy[prop]),
    ...props.image.map(prop => tropy[prop])
  ],
  selection: [
    tropy.note,
    tropy.transcription,
    ...props.selection.map(prop => tropy[prop]),
    ...props.image.map(prop => tropy[prop])
  ]
}
