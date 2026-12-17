import { clipboard } from 'electron'
import { CodeError, HttpError, statusOf } from '../common/error.js'
import { info, warn } from '../common/log.js'
import { protocolURL } from '../common/project-file.js'
import { SYNTAX } from '../common/search.js'
import * as act from './actions.js'
import { id, object, urlId, validation } from './api/schema.js'

const fail = (status, body) =>
  new HttpError({ status, body })

// Route for tropy://project{pathname} URLs:
//
// Opens the project and calls handler (if any)
// with the args and the project window.
//
// Resolves with the project, or null if none was opened.
function projectRoute (pathname, { operationId, summary, params, query }, handler) {
  return {
    operationId,
    // Readable form, e.g. /{item}[/{photo}] for /:item{/:photo}?
    url: 'tropy://project' + pathname
      .replace(/\{([^}]*)\}\?/g, '[$1]')
      .replace(/:(\w+)/g, '{$1}'),
    pattern: new URLPattern({ hostname: 'project', pathname }),
    summary,
    params,
    query,
    async handler (app, args, opts) {
      let opened = await openProject(app, args.urlId, opts)

      if (opened == null)
        return null

      if (handler)
        await handler(args, projectWindow(app, opened.win, opts.agent))

      return opened.project
    }
  }
}

function projectWindow (app, win, agent) {
  return {
    dispatch (action) {
      app.dispatch({
        ...action,
        meta: { ...action.meta, agent }
      }, win)
    },

    async rsvp (action) {
      let response = await app.wm.rsvp(win, {
        ...action,
        meta: { ...action.meta, silent: true, agent }
      })

      return response.payload
    }
  }
}

// Route for tropy://{hostname} URLs:
// Shows an app window. Resolves with null.
function windowRoute (hostname, { operationId, summary }, handler) {
  return {
    operationId,
    url: `tropy://${hostname.match(/\w+/)[0]}`,
    pattern: new URLPattern({ hostname, pathname: '' }),
    summary,
    params: object({}),
    async handler (app) {
      await handler(app)
      return null
    }
  }
}

const ROUTES = Object.freeze([
  projectRoute('{/:urlId}?', {
    operationId: 'tropy.project',
    summary: 'Open a project; without URL id, the current or most recent one',
    params: object({ urlId: { ...urlId, default: 'current' } })
  }),

  projectRoute('/:urlId/items', {
    operationId: 'tropy.items',
    summary: 'Show all items, or search them (q)',
    params: object({ urlId }, ['urlId']),
    query: object({
      q: {
        type: 'string',
        maxLength: 1024,
        description: `Search query. ${SYNTAX} ` +
          'Invalid queries open with the error shown in the search field.'
      }
    })
  }, ({ q = '' }, win) =>
    win.dispatch(act.nav.show({
      view: { name: 'project' },
      query: q,
      tags: []
    }))),

  projectRoute('/:urlId/items/:item{/:photo}?{/:selection}?', {
    operationId: 'tropy.item',
    summary: 'Show an item, photo or selection',
    params: object({ urlId, item: id, photo: id, selection: id },
      ['urlId', 'item'])
  }, async ({ item, photo, selection }, win) => {
    // The window rejects unknown or mismatched ids (nav.open.item throws);
    // the window manager's own errors (timeout, closed) are CodeErrors.
    try {
      await win.rsvp(act.nav.open.item({ id: item, photo, selection }))
    } catch (err) {
      if (err instanceof CodeError) throw err
      throw fail(404, `unknown item, photo or selection: ${item}`)
    }
  }),

  projectRoute('/:urlId/lists/:list', {
    operationId: 'tropy.list',
    summary: 'Show a list (not verified)',
    params: object({ urlId, list: id }, ['urlId', 'list'])
  }, ({ list }, win) =>
    win.dispatch(act.nav.show({
      view: { name: 'list', id: list },
      query: '',
      tags: []
    }))),

  projectRoute('/:urlId/tags/:tag', {
    operationId: 'tropy.tag',
    summary: 'Show the items with a tag (not verified)',
    params: object({ urlId, tag: id }, ['urlId', 'tag'])
  }, ({ tag }, win) =>
    win.dispatch(act.nav.show({
      view: { name: 'project' }, tags: [tag], query: ''
    }))),

  projectRoute('/:urlId/trash', {
    operationId: 'tropy.trash',
    summary: 'Show the trash',
    params: object({ urlId }, ['urlId'])
  }, (args, win) =>
    win.dispatch(act.nav.show({ view: { name: 'trash' }, query: '', tags: [] }))),

  windowRoute('(prefs|preferences)', {
    operationId: 'tropy.preferences',
    summary: 'Show the preferences'
  }, (app) =>
    app.showPreferencesWindow()),

  windowRoute('(about|version)', {
    operationId: 'tropy.about',
    summary: 'Show the about window'
  }, (app) =>
    app.showAboutWindow()),

  {
    operationId: 'tropy.account.link',
    url: 'tropy://account/link',
    summary: 'Link this device with a code from the Tropy account website',
    pattern: new URLPattern({ hostname: 'account', pathname: '/link' }),
    params: object({}),
    query: object({
      code: { type: 'string', pattern: '^[0-9A-Fa-f]{5}-?[0-9A-Fa-f]{5}$' }
    }, ['code']),
    hide: true,
    async handler (app, { code }) {
      if (await app.account.redeem(code))
        await app.showPreferencesWindow({ pane: 'account' })

      return null
    }
  }
])

export class ProtocolHandler {
  constructor (app) {
    this.app = app
  }

  // The documented tropy:// url routes, e.g. for the API and MCP.
  get routes () {
    return ROUTES.filter(route => !route.hide)
  }

  start () {
    this.app
      .on('app:copy-url', this.handleCopyURL)
      .on('app:copy-project-url', this.handleCopyProjectURL)
      .on('app:copy-item-link', this.handleCopyItemLink)
      .on('app:copy-photo-link', this.handleCopyPhotoLink)
  }

  stop () {
    this.app
      .off('app:copy-url', this.handleCopyURL)
      .off('app:copy-project-url', this.handleCopyProjectURL)
      .off('app:copy-item-link', this.handleCopyItemLink)
      .off('app:copy-photo-link', this.handleCopyPhotoLink)
  }

  // Resolves with the result of the url's route.
  // With prompt, unknown projects can be picked in a file dialog.
  // Hidden routes match only with `hidden=true`.
  async handle (url, {
    prompt = false,
    agent = 'tropy-url',
    hidden = false
  } = {}) {
    try {
      url = new URL(url)
    } catch {
      throw fail(400, `invalid url: ${url}`)
    }

    if (url.protocol !== 'tropy:')
      throw fail(400, `not a tropy url: ${url}`)

    let input = {
      hostname: url.hostname.toLowerCase(),
      pathname: url.pathname
    }

    for (let route of ROUTES) {
      if (route.hide && !hidden)
        continue

      let match = route.pattern.exec(input)

      if (match) {
        let params = decode(match.pathname.groups)
        let query = Object.fromEntries(url.searchParams)

        await validate(route.params, params)
        await validate(route.query ?? object({}), query)

        try {
          return await route.handler(this.app, { ...query, ...params }, {
            prompt,
            agent
          })
        } catch (err) {
          throw (err.status) ? err : new HttpError({
            status: statusOf(err) || 500,
            body: err.message
          }, { cause: err })
        }
      }
    }

    throw fail(404, `unknown tropy url: ${url}`)
  }

  copy (project, { item, photo, selection } = {}) {
    if (!project) return

    clipboard
      .writeText(protocolURL(project.path, { item, photo, selection }))
      .catch(err => warn({ err }, 'failed to copy protocol url'))
  }

  async handleRequest (url, { agent } = {}) {
    info({ url }, 'opening url')

    try {
      return await this.handle(url, { prompt: true, agent, hidden: true })
    } catch (err) {
      warn({ err, url }, 'failed to open url')
    }
  }

  handleCopyURL = (_, { target }) => {
    this.copy(target)
  }

  handleCopyProjectURL = (win) => {
    this.copy(this.app.pm.get(win))
  }

  handleCopyItemLink = (win, { target }) => {
    this.copy(this.app.pm.get(win), {
      item: target.id,
      photo: target.photos[0]
    })
  }

  handleCopyPhotoLink = (win, { target }) => {
    this.copy(this.app.pm.get(win), {
      item: target.item,
      photo: target.id,
      selection: target.selection
    })
  }
}

async function openProject (app, urlId, { prompt }) {
  // Without prompt (e.g. from the API), no error dialogs either.
  let opened = await app.pm.openByUrlId(urlId, { silent: !prompt })

  if (opened == null) {
    if (!prompt)
      throw fail(404, `unknown project: ${urlId}`)

    if (urlId === 'current') {
      app.pm.show()
      return null
    }

    let file = await app.pm.pick()

    if (!file)
      return null

    opened = await app.pm.open(file)
  }

  return {
    win: opened.win,
    project: app.pm.describe(opened.project.path)
  }
}

function decode (groups) {
  let params = {}

  for (let [name, value] of Object.entries(groups)) {
    if (value == null)
      continue

    try {
      params[name] = decodeURIComponent(value)
    } catch {
      throw fail(400, `malformed tropy url segment: ${value}`)
    }
  }

  return params
}

let ajv

async function validate (schema, params) {
  if (schema == null)
    return

  if (ajv == null) {
    let { default: Ajv } = await import('ajv')
    ajv = new Ajv(validation.strings)
  }

  let fn = ajv.compile(schema)

  if (!fn(params))
    throw fail(400, ajv.errorsText(fn.errors, { dataVar: 'params' }))
}
