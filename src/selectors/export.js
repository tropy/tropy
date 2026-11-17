import { builtins, ctx, props as properties } from '../common/export.js'
import { xsd } from '../common/ns.js'
import { version } from '../common/release.js'
import { compact, blank, URI, get, pick, stringify } from '../common/util.js'
import { close, rectangle } from '../common/geometry.js'
import { serialize } from '../editor/serialize.js'
import { getListPath } from './lists.js'
import { selectActiveItemIds } from '../slices/nav/selectors.js'
import { selectItemSequence } from '../slices/qr.js'

const RESERVED = Object.fromEntries(properties.all.map(prop => ([prop, true])))

export const getExportItemIds = (state, { id } = {}) => {
  if (id?.length > 0)
    return id

  let ids = selectActiveItemIds(state)
  return (ids.length > 0) ? ids : selectItemSequence(state)
}

export const getExportItems = (state, props = {}) => {
  let context = ctx.item
  let ids = getExportItemIds(state, props)

  let graph = ids.map(id =>
    exportItem(context, state.items[id], state))

  return {
    '@context': context,
    '@graph': graph,
    version
  }
}

const exportItem = (context, item, state) => {
  let output = {
    '@type': 'Item',
    template: item.template
  }

  addMetadata(context, output, state.metadata[item.id], state.ontology, builtins.item)

  if (item.lists.length > 0) {
    output.list = item.lists
      .map(id => getListPath(state, { id }))
      .filter(x => !blank(x))
  }

  if (item.tags.length > 0) {
    output.tag = item.tags
      .map(id => get(state, ['tags', id, 'name']))
      .filter(x => !blank(x))
  }

  if (item.photos.length > 0) {
    output.photo = item.photos.map(id =>
      exportPhoto(context, state.photos[id], state))
  }

  return output
}

const exportPhoto = (context, photo, state) => {
  let output = {
    '@type': 'Photo',
    ...pick(photo, properties.photo),
    ...pick(photo, properties.image)
  }

  addMetadata(context, output, state.metadata[photo.id], state.ontology, builtins.photo)

  if (photo.notes.length > 0) {
    output.note = photo.notes.map(id =>
      exportNote(state.notes[id], state.settings?.export?.note))
  }

  if (photo.transcriptions.length > 0) {
    output.transcription = compact(photo.transcriptions.map(id =>
      exportTranscription(
        state.transcriptions[id],
        state.settings?.export?.transcription
      )))
  }

  if (photo.selections.length > 0) {
    output.selection = photo.selections.map(id =>
      exportSelection(context, state.selections[id], state))
  }

  return output
}

const exportSelection = (context, selection, state) => {
  let output = {
    '@type': 'Selection',
    ...pick(selection, properties.selection),
    ...pick(selection, properties.image)
  }

  output.polygon = stringify(close(selection.polygon ?? rectangle(selection)))

  addMetadata(context, output, state.metadata[selection.id], state.ontology, builtins.selection)

  if (selection.notes.length > 0) {
    output.note = selection.notes.map(id =>
      exportNote(state.notes[id], state.settings?.export?.note))
  }

  if (selection.transcriptions.length > 0) {
    output.transcription = compact(selection.transcriptions.map(id =>
      exportTranscription(
        state.transcriptions[id],
        state.settings?.export?.transcription
      )))
  }

  return output
}

const exportNote = (note, opts) => ({
  '@type': 'Note',
  ...serialize(note, opts)
})

const exportTranscription = (transcription, opts) => (
  (transcription.status < 1) ? null : {
    '@type': 'Transcription',
    text: transcription.text,
    alto: opts?.format?.alto ? transcription.data : undefined
  })

const addMetadata = (context, into, data, ontology = {}, skip = []) => {
  for (let prop in data) {
    if (prop === 'id') continue
    if (prop === 'pending') continue
    if (skip.includes(prop)) continue

    let [vocab, name] = URI.split(prop)

    if ((name in context) || (name in RESERVED)) {
      if (prop !== (context[name]?.['@id'] || context[name])) {
        let prefix = get(ontology.vocab, [vocab, 'prefix'])

        if (prefix) {
          if (prefix in context) {
            if (context[prefix] === vocab) {
              name = `${prefix}:${name}`
            } else {
              name = prop
            }

          } else {
            context[prefix] = vocab
            name = `${prefix}:${name}`
          }

        } else {
          name = prop
        }
      }

    } else {
      if (vocab !== context['@vocab']) {
        context[name] = toContext(prop, data[prop].type)
      }
    }

    into[name] = toValue(data[prop], context[name])
  }
}

const toValue = ({ type, text }, context = {}) => {
  if (context['@type']) {
    if (type === context['@type'])
      return text

  } else {
    if (type === xsd.string)
      return text
    if (type === xsd.integer)
      return Number(text)
  }

  return {
    '@type': type,
    '@value': text
  }
}

const toContext = (prop, type) =>
  (type === xsd.string || type === xsd.integer) ?
    prop :
      { '@id': prop, '@type': type }
