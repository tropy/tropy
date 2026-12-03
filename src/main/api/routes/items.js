import act from '../../../actions/api.js'
import { item } from '../../actions.js'
import { parse, SYNTAX } from '../../../common/search.js'
import * as COLUMN from '../../../slices/columns/builtin.js'
import { fail, found } from '../errors.js'
import { photoFields } from './photos.js'
import { id, idParams, ids, object, some, strings, withUrlId } from '../schema.js'

// Shared by /items and /lists/:id/items.
export const findItems = ({ operationId, summary, params }) => ({
  schema: {
    operationId,
    summary,
    params,
    querystring: object({
      tag: { ...ids, description: 'Only items with all of these tags' },
      q: {
        type: 'string',
        maxLength: 1024,
        description: `Full-text search query. ${SYNTAX} ` +
          'Invalid queries fail (400).'
      },
      sort: {
        type: 'string',
        description: 'Sort by item.created, item.modified, item.template, ' +
          'added (list position) or a metadata property URI; ' +
          'defaults to the title, or added in lists, like the app'
      },
      reverse: {
        type: 'boolean',
        default: false,
        description: 'Sort in descending order'
      }
    })
  },
  async handler ({ params, query, rsvp }) {
    if (query.sort === COLUMN.POSITION.id && params.id == null)
      throw fail(400, 'sort by added (list position) needs a list')

    let [error] = parse(query.q || '').errors
    if (error)
      throw fail(400, `invalid query: ${error.code} at ${error.offset}`)

    return rsvp(act.item.find({
      view: (params.id == null) ?
        { name: 'project' } :
        { name: 'list', id: params.id },
      tags: query.tag,
      sort: { column: query.sort, asc: !query.reverse },
      query: query.q
    }))
  }
})

export default async function items (fastify) {
  fastify.post('/import', {
    bodyLimit: 16 * 1024 * 1024,
    schema: {
      operationId: 'items.import',
      summary: 'Import items from image files or JSON-LD data',
      description: 'Requires files or data. ' +
        'Waits until the import is done, which can take a long time: ' +
        'clients may time out while the import continues, ' +
        'so check for the imported items before retrying.',
      params: withUrlId(),
      body: {
        ...object({
          files: { ...strings, description: 'Paths of image or JSON-LD files' },
          data: {
            type: ['object', 'array'],
            items: { type: 'object' },
            description: 'Items in Tropy\'s JSON-LD export format'
          },
          list: { ...id, description: 'Add the items to this list' },
          createLists: {
            type: 'boolean',
            description: 'Create lists from the data; defaults to the project setting'
          },
          tagColor: {
            type: 'string',
            description: 'Color of new tags; defaults to the project setting'
          }
        }),
        ...some('files', 'data')
      }
    }
  }, async ({ body, rsvp }, reply) => {
    let { createLists, tagColor, ...rest } = body

    // Imports can take a long time: wait without a timeout.
    let payload = await rsvp(
      act.import(rest, { createLists, tagColor }),
      { timeout: 0 })

    reply.code(201)
    return payload
  })

  fastify.get('/items', findItems({
    operationId: 'items.find',
    summary: 'Find items',
    params: withUrlId()
  }))

  fastify.get('/items/:id', {
    schema: { operationId: 'items.show', summary: 'Show an item', params: idParams }
  }, async ({ params, rsvp }) =>
    found(await rsvp(act.item.show({ id: params.id }))))

  fastify.post('/items/:id/merge', {
    schema: {
      operationId: 'items.merge',
      summary: 'Merge items into an item',
      description: 'Like Merge Items in the app. ' +
        'The item gets the photos of the other items, in this order, ' +
        'and all of their tags and lists. ' +
        'Its own metadata stays; ' +
        'empty fields take the first value from the other items. ' +
        'The other items move to the trash. Returns the merged item.',
      params: idParams,
      body: object({
        items: {
          ...ids,
          minItems: 1,
          uniqueItems: true,
          description: 'Ids of the items to merge into this item'
        }
      }, ['items'])
    }
  }, async ({ body, params, rsvp }) =>
    rsvp(item.merge([params.id, ...body.items])))

  fastify.post('/items/:id/explode', {
    schema: {
      operationId: 'items.explode',
      summary: 'Move photos of an item to new items',
      description: 'Like Explode Item and Move Photo to New Item in the app. ' +
        'Each photo becomes a new item ' +
        'with a copy of the item\'s metadata, tags and lists. ' +
        'Returns the item and the new items, in photo order.',
      params: idParams,
      body: object({
        photos: {
          ...ids,
          minItems: 1,
          uniqueItems: true,
          description: 'Ids of the photos to move; defaults to all but the first'
        }
      })
    }
  }, async ({ body, params, rsvp }, reply) => {
    let { [params.id]: original, ...items } =
      await rsvp(item.explode({ ...body, id: params.id }))

    reply.code(201)
    return { item: original, items: Object.values(items) }
  })

  fastify.get('/items/:id/photos', {
    schema: {
      operationId: 'items.photos.find',
      summary: 'List the photos of an item',
      description: photoFields,
      params: idParams
    }
  }, async ({ params, rsvp }) =>
    found(await rsvp(act.photo.find({ item: params.id }))))

  fastify.get('/items/:id/tags', {
    schema: {
      operationId: 'items.tags.find',
      summary: 'List the tags of an item',
      params: idParams,
      querystring: object({
        reverse: { type: 'boolean', description: 'Reverse the order' }
      })
    }
  }, async ({ params, query, rsvp }) =>
    found(await rsvp(act.tag.find({
      id: params.id,
      reverse: query.reverse
    }))))

  fastify.post('/items/:id/tags', {
    schema: {
      operationId: 'items.tags.add',
      summary: 'Add tags to an item',
      params: idParams,
      body: object({
        tags: { ...strings, description: 'Tag ids or names' }
      }, ['tags'])
    }
  }, async ({ body, params, rsvp }) =>
    rsvp(act.tag.add({ id: params.id, ...body })))

  fastify.delete('/items/:id/tags', {
    schema: {
      operationId: 'items.tags.remove',
      summary: 'Remove tags from an item',
      params: idParams,
      querystring: object({
        tag: { ...strings, description: 'Tag ids or names; all tags if omitted' }
      })
    }
  }, async ({ params, query, rsvp }) =>
    rsvp(query.tag ?
      act.tag.remove({ id: params.id, tags: query.tag }) :
      act.tag.clear({ id: params.id })))

  fastify.get('/items/:id/transcriptions', {
    schema: {
      operationId: 'items.transcriptions.find',
      summary: 'List the transcriptions of an item',
      description: 'Plain text joins the transcriptions\' text.',
      produces: ['application/json', 'text/plain'],
      params: idParams,
      querystring: object({
        separator: {
          type: 'string',
          pattern: '^[*_=-]+$',
          description: 'Separator line between transcriptions in plain text'
        }
      })
    }
  }, async ({ format, params, query, rsvp }) =>
    found(await rsvp(act.transcription.find({
      id: params.id,
      format,
      separator: query.separator
    }))))
}
