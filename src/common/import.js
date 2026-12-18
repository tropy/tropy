import gt from 'semver/functions/gt.js'
import { ctx, builtins } from './export.js'
import { expand } from './json.js'
import { toPolygon } from './math.js'
import { rdfs, tropy, xsd, dc, dcterms } from './ns.js'
import { URI, any, array, morph, omit, get, decodeListPath } from './util.js'

// Expand JSON-LD and ungroup item graph for backwards compatibility!
export async function normalize (json) {
  if (Array.isArray(json)) {
    if (!json[0]?.['@context']) {
      json = {
        '@context': ctx.item,
        '@graph': json
      }
    }
  } else {
    if (!json['@context']) {
      json['@context'] = ctx.item
    }
  }

  // Hoist nested contexts used until 1.8.0
  if (json.version && !gt(json.version, '1.8.0')) {
    json['@context'] = {
      ...json['@context'],
      ...ctx.item
    }
  }

  return array(await expand(json)).flatMap(g =>
    (!g['@graph']) ?
      g :
      g['@graph'].map(item =>
        (tropy.template in item) ? item : {
          [tropy.template]: g[tropy.template],
          ...item
        }))
}

const flatten = (node) =>
  array(node)
    .flatMap(container => container['@list'] || container)

const coerce = (value, key) => {
  switch (key) {
    case dc.date:
    case dcterms.date:
      return tropy.date
    default:
      return (typeof value === 'number') ? xsd.integer : xsd.string
  }
}

const toValue = (node, key) => {
  let text
  let type

  if (node['@id']) {
    type = rdfs.Class
    text = node['@id']

  } else {
    text = node['@value']
    type = node['@type'] || coerce(text, key)
  }

  return { text, type }
}

const toFirstValue = (key, values) =>
  toValue(values[0], key)

const getMetadata = (data, type) =>
  morph(omit(data, props[type]), (md, prop, values) => {
    if (values.length > 0)
      md[prop] = toFirstValue(prop, values)
  })

const getProps = (data, type, ...args) =>
  morph(data, (img, prop, values) => {
    if (values.length === 0)
      return

    let value = any(values[0], '@value', '@id')
    if (value === undefined)
      return
    if (props[type].skip.includes(prop))
      return
    if (!props[type].includes(prop))
      return

    img[URI.split(prop)[1]] = value
  }, ...args)

const getPhoto = (data) => ({
  data: getMetadata(data, 'photo'),
  id: get(data, ['@id', 0]),
  image: getProps(data, 'photo', {
    checksum: 'badc0de',
    mimetype: 'image/x.pending'
  }),
  notes: flatten(data[tropy.note]).map(getNote),
  selections: flatten(data[tropy.selection]).map(getSelection),
  template: get(data, [tropy.template, 0, '@id']),
  transcriptions: flatten(data[tropy.transcription]).map(getTranscription),
  type: get(data, ['@type', 0])
})

const getSelection = (data) => {
  let { polygon, x, y, width, height, ...props } =
    getProps(data, 'selection')

  return {
    data: getMetadata(data, 'selection'),
    id: get(data, ['@id', 0]),
    notes: flatten(data[tropy.note]).map(getNote),
    type: get(data, ['@type', 0]),
    template: get(data, [tropy.template, 0, '@id']),
    transcriptions: flatten(data[tropy.transcription]).map(getTranscription),
    polygon: isPolygon(polygon) ? polygon : toPolygon({
      x: toNumber(x),
      y: toNumber(y),
      width: toNumber(width),
      height: toNumber(height)
    }),
    ...props
  }
}

const toNumber = (value) => {
  let number = Number(value)
  return Number.isFinite(number) ? number : undefined
}

// Closed polygon: a nested array of points, the first one repeated.
// Anything else is ignored in favor of the selection's rectangle.
const isPolygon = (value) =>
  Array.isArray(value) &&
  value.length >= 4 &&
  value.every(isPoint) &&
  value[0].every((n, i) => n === value.at(-1)[i])

const isPoint = (value) =>
  Array.isArray(value) &&
  value.length === 2 &&
  value.every(Number.isFinite)

const getNote = (data) => ({
  language: get(data, [tropy.html, 0, '@language']),
  html: get(data, [tropy.html, 0, '@value'])
})

const getTranscription = (data) => ({
  text: get(data, [tropy.text, 0, '@value']),
  alto: get(data, [tropy.alto, 0, '@value'])
})

export function *eachItem (graph) {
  for (let data of graph) {
    yield ({
      data: getMetadata(data, 'item'),
      id: get(data, ['@id', 0]),
      lists: (data[tropy.list] || []).map(n => decodeListPath(n['@value'])),
      photos: flatten(data[tropy.photo]).map(getPhoto),
      tags: (data[tropy.tag] || []).map(n => n['@value']),
      template: get(data, [tropy.template, 0, '@id']),
      type: get(data, ['@type', 0])
    })

  }
}

const props = {
  item: ['@id', '@type', ...builtins.item],
  photo: ['@id', '@type', ...builtins.photo],
  selection: ['@id', '@type', ...builtins.selection]
}

props.photo.skip = [
  '@id', '@type', tropy.template, tropy.selection, tropy.note,
  tropy.transcription
]

props.selection.skip = [
  '@id', '@type', tropy.note, tropy.transcription
]
