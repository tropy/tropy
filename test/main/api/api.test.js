import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { mkapi } from '../../support/api.js'
import { version } from '#tropy/common/release.js'
import { API, ITEM, METADATA, TAG } from '#tropy/constants/index.js'

describe('api', () => {
  let api = mkapi()

  describe('server', () => {
    it('reports status', async () => {
      expect((await api.get('/')).json()).to.include({
        status: 'ok',
        name: 'Tropy',
        version,
        apiVersion: 1,
        locale: 'de'
      }).and.to.have.property('channel')

    })

    it('rejects foreign hosts and cross-origin requests', async () => {
      for (let headers of [
        { host: 'evil.com' },
        { origin: 'https://evil.com' },
        { 'sec-fetch-site': 'cross-site' }
      ]) {
        let res = await api.app.inject({ url: '/', headers })
        expect(res.statusCode).to.equal(403)
      }
    })

    it('redirects legacy URLs', async () => {
      for (let [url, location] of [
        ['/project/items/42/tags?reverse=true', '/projects/current/items/42/tags?reverse=true'],
        ['/project/foo/items/42', '/projects/foo/items/42']
      ]) {
        let res = await api.get(url)

        expect(res.statusCode).to.equal(308)
        expect(res.headers.location).to.equal(location)
      }
    })

    it('lists known projects', async () => {
      expect((await api.get('/projects')).json()).to.eql([
        {
          urlId: 'foo',
          path: '/projects/foo.tropy',
          open: true,
          url: 'tropy://project/foo'
        },
        {
          urlId: 'closed',
          path: '/projects/closed.tropy',
          open: false,
          url: 'tropy://project/closed'
        }
      ])

      expect((await api.get('/projects?open=true')).json().map(p => p.urlId))
        .to.eql(['foo'])
      expect((await api.get('/projects?open=false')).json().map(p => p.urlId))
        .to.eql(['closed'])
    })

    it('creates and opens projects', async () => {
      let dir = await mkdtemp(join(tmpdir(), 'tropy-api-'))
      let path = join(dir, 'New Atlas.tropy')

      let res = await api.post('/projects', { path, name: 'Atlas', create: true })

      expect(res.statusCode).to.equal(201)
      expect(res.headers.location).to.equal('/projects/New%20Atlas')
      expect(res.json()).to.include({ path, open: true })
      // Without error dialogs in the app.
      expect(api.pm.open.mock.calls[0].arguments[1])
        .to.eql({ create: { name: 'Atlas' }, silent: true })

      await writeFile(path, '')

      for (let [body, status] of [
        [{ path }, 409],
        [{ path: join(dir, 'missing', '..', 'New Atlas.tropy') }, 409],
        [{ path: 'New Atlas.tropy' }, 400],
        [{ path: join(dir, 'atlas.txt') }, 400],
        [{ path: join(dir, '.tropy') }, 400],
        [{ path: join(dir, 'missing', 'atlas.tropy') }, 400]
      ]) {
        expect((await api.post('/projects', { ...body, create: true })).statusCode, body.path)
          .to.equal(status)
      }
    })

    it('opens existing projects', async () => {
      let dir = await mkdtemp(join(tmpdir(), 'tropy-api-'))
      let closed = join(dir, 'closed.tropy')
      let open = join(dir, 'foo.tropy')

      await writeFile(closed, '')
      await writeFile(open, '')

      let res = await api.post('/projects', { path: closed })

      expect(res.statusCode).to.equal(200)
      expect(res.headers.location).to.equal('/projects/closed')
      expect(api.pm.open.mock.calls.at(-1).arguments)
        .to.eql([closed, { silent: true }])

      // Open projects are returned, without focusing their window.
      let calls = api.pm.open.mock.callCount()
      expect((await api.post('/projects', { path: open })).json())
        .to.include({ path: open, open: true })
      expect(api.pm.open.mock.callCount()).to.equal(calls)

      for (let [body, status] of [
        [{ path: join(dir, 'missing.tropy') }, 404],
        [{ path: closed, name: 'Atlas' }, 400]
      ]) {
        expect((await api.post('/projects', body)).statusCode, body.path)
          .to.equal(status)
      }
    })

    it('maps failed creates to their status', async () => {
      let dir = await mkdtemp(join(tmpdir(), 'tropy-api-'))

      api.pm.open.mock.mockImplementationOnce(async () => {
        throw Object.assign(new Error('permission denied'), { code: 'EACCES' })
      })

      let res = await api.post('/projects', { path: join(dir, 'a.tropy'), create: true })
      expect(res.statusCode).to.equal(403)
    })

    it('shows known projects', async () => {
      // URL ids are encoded in paths, plain in responses
      expect((await api.get('/projects/Krak%C3%B3w%20Atlas')).json())
        .to.include({
          urlId: 'Kraków Atlas',
          path: '/projects/Kraków Atlas.tropy'
        })

      expect((await api.get('/projects/missing')).statusCode).to.equal(404)
    })

    it('closes projects', async () => {
      let res = await api.post('/projects/foo/close')

      expect(res.statusCode).to.equal(200)
      expect(res.json()).to.include({ path: '/projects/foo.tropy' })
      expect(api.pm.close.mock.calls.at(-1).arguments)
        .to.eql(['/projects/foo.tropy'])

      expect((await api.post('/projects/closed/close')).statusCode).to.equal(200)
      expect((await api.post('/projects/missing/close')).statusCode).to.equal(404)
    })

    it('requires projects to be open', async () => {
      let res = await api.get('/projects/closed/items')

      expect(res.statusCode).to.equal(409)
      expect(res.json().detail).to.include('tropy://project/closed')
      expect(api.actions).to.be.empty
    })

    it('responds with problem details for unknown projects', async () => {
      let res = await api.get('/projects/missing/items')

      expect(res.statusCode).to.equal(404)
      expect(res.headers['content-type']).to.match(/^application\/problem\+json/)
      expect(res.json()).to.eql({
        title: 'Not Found',
        status: 404,
        detail: 'unknown project: missing',
        code: 'NOT_FOUND'
      })
      expect(api.actions).to.be.empty
    })

    it('responds with problem details for unknown routes', async () => {
      let res = await api.get('/nothing/here')

      expect(res.statusCode).to.equal(404)
      expect(res.headers['content-type']).to.match(/^application\/problem\+json/)
      expect(res.json()).to.include({ detail: 'route not found: GET /nothing/here' })
    })
  })

  describe('requests', () => {
    it('hands actions off to the project window', async () => {
      api.respond({ id: 42 })
      let res = await api.get('/projects/foo/items/42')

      expect(res.json()).to.eql({ id: 42 })
      expect(api.rsvp.mock.calls[0].arguments[0]).to.equal(api.window('foo'))
      expect(api.action.type).to.equal(API.ITEM.SHOW)
      expect(api.action.meta).to.include({ silent: true })
      expect(api.action.payload).to.eql({ id: 42 })
    })

    it('responds with 404 when nothing is found', async () => {
      let res = await api.get('/projects/foo/items/42')

      expect(res.statusCode).to.equal(404)
      expect(res.json()).to.include({ code: 'NOT_FOUND' })
    })

    it('responds with 204 when commands return nothing', async () => {
      let res = await api.delete('/projects/foo/items/1/tags?tag=Foo')

      expect(res.statusCode).to.equal(204)
      expect(api.action.payload).to.eql({ id: [1], tags: ['Foo'] })
    })

    it('maps window errors to HTTP status codes', async () => {
      for (let [code, status] of [
        ['EINVAL', 400],
        ['ENOENT', 404],
        ['ETIMEDOUT', 504],
        ['ECANCELED', 503],
        ['EOTHER', 500]
      ]) {
        api.respond(() => { throw Object.assign(new Error(code), { code }) })
        expect((await api.get('/projects/foo/items/1')).statusCode)
          .to.equal(status)
      }
    })

    it('lists validation errors', async () => {
      let res = await api.post('/projects/foo/tags', { name: '', items: [0] })

      expect(res.json()).to.include({ status: 400, code: 'FST_ERR_VALIDATION' })
      expect(res.json().errors).to.eql([
        { in: 'body', pointer: '/name', detail: 'must NOT have fewer than 1 characters' },
        { in: 'body', pointer: '/items/0', detail: 'must be >= 1' }
      ])
    })

    it('validates params, queries and bodies', async () => {
      for (let res of [
        await api.get('/projects/foo/items/abc'),
        await api.get('/projects/foo/photos/1/file.gif'),
        await api.get('/projects/foo/photos/1/file.raw'),
        await api.get('/projects/foo/items/0'),
        await api.get('/projects/foo/lists/1?expand'),
        await api.get(`/projects/foo/items?q=${'x'.repeat(1025)}`),
        await api.post('/projects/foo/lists', { name: 'Foo', parent: '2' }),
        await api.post('/projects/foo/tags', { color: 'red' }),
        await api.post('/projects/foo/notes', { html: 'x', photo: 0 }),
        await api.post('/projects/foo/import', { data: 'nope' }),
        await api.patch('/projects/foo/data/1')
      ]) {
        expect(res.statusCode).to.equal(400)
      }

      expect(api.actions).to.be.empty
    })

    it('rejects unknown parameters', async () => {
      for (let [res, pointer] of [
        [await api.get('/projects/foo/items?tags=1'), '/tags'],
        [await api.post('/projects/foo/tags', { name: 'Foo', item: [1] }), '/item']
      ]) {
        expect(res.statusCode).to.equal(400)
        expect(res.json().errors.map(e => e.pointer)).to.include(pointer)
      }

      expect(api.actions).to.be.empty
    })

    it('accepts only JSON bodies', async () => {
      let res = await api.app.inject({
        method: 'POST',
        url: '/projects/foo/tags',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        payload: 'name=Foo'
      })

      expect(res.statusCode).to.equal(415)
      expect(api.actions).to.be.empty
    })
  })

  describe('items', () => {
    it('finds items by tag', async () => {
      api.respond([{ id: 1 }])
      let res = await api.get('/projects/foo/items?tag=1&tag=2&reverse=true')

      expect(res.json()).to.eql([{ id: 1 }])
      expect(api.action.type).to.equal(ITEM.FIND)
      expect(api.action.payload).to.deep.include({
        view: { name: 'project' },
        tags: [1, 2],
        sort: { column: undefined, asc: false }
      })
    })

    it('finds the items in a list, not in the root list', async () => {
      api.respond([])
      await api.get('/projects/foo/lists/3/items')
      expect(api.action.payload.view).to.eql({ name: 'list', id: 3 })

      let res = await api.get('/projects/foo/lists/0/items')
      expect(res.statusCode).to.equal(400)
    })

    it('sorts by list position only in lists', async () => {
      let res = await api.get('/projects/foo/items?sort=added')

      expect(res.statusCode).to.equal(400)
      expect(api.actions).to.be.empty
    })

    it('rejects invalid queries', async () => {
      let q = Array.from({ length: 33 }, (_, i) => `w${i}`).join('%20')
      let res = await api.get(`/projects/foo/items?q=${q}`)

      expect(res.statusCode).to.equal(400)
      expect(res.json().detail).to.match(/^invalid query: too-many-terms at/)
      expect(api.actions).to.be.empty
    })

    it('merges items into an item', async () => {
      await api.post('/projects/foo/items/1/merge', { items: [3, 2] })

      expect(api.action).to.include({ name: 'item.merge' })
      expect(api.action.payload).to.eql([1, 3, 2])

      for (let items of [[], [2, 2]])
        expect((await api.post('/projects/foo/items/1/merge', { items }))
          .statusCode).to.equal(400)
    })

    it('moves photos of an item to new items', async () => {
      api.respond({ 1: { id: 1 }, 5: { id: 5 }, 6: { id: 6 } })
      let res = await api.post('/projects/foo/items/1/explode', { photos: [12, 13] })

      expect(res.statusCode).to.equal(201)
      expect(res.json()).to.eql({ item: { id: 1 }, items: [{ id: 5 }, { id: 6 }] })
      expect(api.action).to.include({ name: 'item.explode' })
      expect(api.action.payload).to.eql({ id: 1, photos: [12, 13] })

      await api.post('/projects/foo/items/1/explode', {})
      expect(api.action.payload).to.eql({ id: 1 })

      for (let photos of [[], [2, 2]])
        expect((await api.post('/projects/foo/items/1/explode', { photos }))
          .statusCode).to.equal(400)
    })

    it('clears all tags when no tag is given', async () => {
      let res = await api.delete('/projects/foo/items/1/tags')

      expect(res.statusCode).to.equal(204)
      expect(api.action.type).to.equal(ITEM.TAG.CLEAR)
    })
  })

  describe('lists', () => {
    it('shows the root list', async () => {
      api.respond([])
      expect((await api.get('/projects/foo/lists/0')).statusCode).to.equal(200)
      expect(api.action.payload).to.include({ id: 0 })
    })
  })

  describe('import', () => {
    it('imports files without a timeout', async () => {
      api.respond([1])
      let res = await api.post('/projects/foo/import', {
        files: ['/a.jpg'],
        createLists: true
      })

      expect(res.statusCode).to.equal(201)
      expect(res.json()).to.eql([1])
      expect(api.action.type).to.equal(ITEM.IMPORT)
      expect(api.action.payload.files).to.eql(['/a.jpg'])
      expect(api.action.meta).to.include({ createLists: true })
      expect(api.rsvp.mock.calls[0].arguments[2]).to.eql({ timeout: 0 })
    })

    it('imports JSON data', async () => {
      let data = [{ 'http://purl.org/dc/terms/title': 'Map' }]

      await api.post('/projects/foo/import', { data, list: 2 })
      expect(api.action.payload).to.deep.include({ data, list: 2 })
    })
  })

  describe('metadata', () => {
    it('saves metadata', async () => {
      let res = await api.patch('/projects/foo/data/5', { title: 'Map' })

      expect(res.statusCode).to.equal(204)
      expect(api.action.type).to.equal(METADATA.SAVE)
      expect(api.action.payload).to.eql({ ids: [5], data: { title: 'Map' } })
    })
  })

  describe('notes', () => {
    it('responds in the requested format', async () => {
      api.respond('# Note')
      let res = await api.app.inject({
        url: '/projects/foo/notes/1',
        headers: { accept: 'text/markdown' }
      })

      expect(res.headers['content-type']).to.match(/^text\/markdown/)
      expect(res.body).to.equal('# Note')
    })

    it('negotiates the format', async () => {
      for (let [accept, format] of [
        [undefined, 'json'],
        ['*/*', 'json'],
        ['text/html,*/*;q=0.8', 'html'],
        ['text/markdown', 'markdown'],
        ['application/json;q=0, text/*, text/html;q=0.5', 'text']
      ]) {
        api.respond(({ payload }) => payload.format === 'json' ? {} : 'Note')
        let res = await api.app.inject({
          url: '/projects/foo/notes/1',
          headers: accept ? { accept } : {}
        })

        expect(res.statusCode).to.equal(200)
        expect(api.action.payload).to.include({ format })
      }

      let res = await api.app.inject({
        url: '/projects/foo/notes/1',
        headers: { accept: 'image/png' }
      })

      expect(res.statusCode).to.equal(406)
      expect(api.actions).to.have.length(5)
    })

    it('requires either a photo or a selection', async () => {
      let res = await api.post('/projects/foo/notes', { html: '<p>x</p>' })

      expect(res.statusCode).to.equal(400)
      expect(res.json().errors.map(e => e.pointer))
        .to.include.members(['/photo', '/selection'])

      res = await api.post('/projects/foo/notes', {
        html: '<p>x</p>',
        photo: 1,
        selection: 2
      })

      expect(res.statusCode).to.equal(400)
      expect(api.actions).to.be.empty
    })

    it('deletes notes', async () => {
      api.respond([1])
      expect((await api.delete('/projects/foo/notes/1')).statusCode).to.equal(204)

      api.respond(null)
      expect((await api.delete('/projects/foo/notes/1')).statusCode).to.equal(404)
    })

    it('responds with 404 for unknown photos or selections', async () => {
      let res = await api.post('/projects/foo/notes', { html: '<p>x</p>', photo: 1 })
      expect(res.statusCode).to.equal(404)
    })
  })

  describe('transcriptions', () => {
    it('has no HTML format', async () => {
      let res = await api.app.inject({
        url: '/projects/foo/transcriptions/1',
        headers: { accept: 'text/html' }
      })

      expect(res.statusCode).to.equal(406)
    })
  })

  describe('view', () => {
    it('shows what the user sees', async () => {
      api.respond({ mode: 'project' })
      let res = await api.get('/projects/foo/view')

      expect(res.json()).to.eql({ mode: 'project' })
      expect(api.action.type).to.equal(API.VIEW.SHOW)
    })
  })

  describe('tags', () => {
    it('creates tags', async () => {
      api.respond({ id: 3 })
      let res = await api.post('/projects/foo/tags', { name: 'Foo' })

      expect(res.statusCode).to.equal(201)
      expect(res.json()).to.eql({ id: 3 })
      expect(api.action.type).to.equal(TAG.CREATE)
    })

    it('looks up tags by id or name', async () => {
      api.respond({ id: 3 })

      expect((await api.get('/projects/foo/tags?name=Foo')).json())
        .to.eql([{ id: 3 }])
      expect(api.action.payload).to.eql({ name: 'Foo' })

      expect((await api.get('/projects/foo/tags/Foo')).statusCode)
        .to.equal(400)
    })

    it('records the user agent with every action', async () => {
      await api.app.inject({
        url: '/projects/foo/tags',
        headers: { 'user-agent': 'curl/8.7.1' }
      })
      expect(api.action.meta).to.include({ agent: 'curl/8.7.1', silent: true })
    })

    it('deletes tags by id', async () => {
      api.respond(3)
      expect((await api.delete('/projects/foo/tags/3')).statusCode).to.equal(204)
      expect(api.action).to.include({ type: TAG.DELETE, payload: 3 })

      api.respond(null)
      expect((await api.delete('/projects/foo/tags/3')).statusCode).to.equal(404)
    })
  })

  describe('photos', () => {
    it('extracts images', async () => {
      api.respond({ data: [1, 2, 3], format: 'png' })
      let res = await api.get('/projects/foo/photos/7/file.png')

      expect(res.headers['content-type']).to.equal('image/png')
      expect([...res.rawPayload]).to.eql([1, 2, 3])
      expect(api.action.payload).to.include({ id: 7 })

      await api.get('/projects/foo/photos/7/file.jpg?width=200&quality=60')
      expect(api.action.meta).to.include({ format: 'jpg', width: 200, quality: 60 })

      expect((await api.get('/projects/foo/photos/7/file.jpg?quality=0')).statusCode)
        .to.equal(400)
    })

    it('extracts photo regions', async () => {
      api.respond({ data: [1], format: 'png' })
      await api.get('/projects/foo/photos/7/file.png?region=10,20,30,40')
      expect(api.action.meta.region)
        .to.eql({ x: 10, y: 20, width: 30, height: 40 })

      for (let region of ['10,20,0,40', '10,20,30', '-1,0,5,5'])
        expect((await api.get(`/projects/foo/photos/7/file.png?region=${region}`))
          .statusCode).to.equal(400)

      expect((await api.get('/projects/foo/selections/7/file.png?region=0,0,5,5'))
        .statusCode).to.equal(400)
    })

    it('rotates photos and selections', async () => {
      api.respond({ 7: { angle: 90 } })
      let res = await api.post('/projects/foo/photos/7/rotate', { by: 90 })
      expect(res.json()).to.eql({ id: 7, angle: 90 })
      expect(api.action.payload).to.eql({ id: 7, by: 90, type: 'photo' })

      await api.post('/projects/foo/selections/7/rotate', { by: -90 })
      expect(api.action.payload).to.include({ type: 'selection' })

      expect((await api.post('/projects/foo/photos/7/rotate', { by: 45 })).statusCode)
        .to.equal(400)

      api.respond(null)
      expect((await api.post('/projects/foo/photos/7/rotate', { by: 90 })).statusCode)
        .to.equal(404)
    })

    it('serves original photo files', async () => {
      api.respond({
        protocol: 'file',
        path: F.image.path('apricot.jpg'),
        mimetype: 'image/jpeg'
      })
      let res = await api.get('/projects/foo/photos/1/original')

      expect(res.statusCode).to.equal(200)
      expect(res.headers['content-type']).to.equal('image/jpeg')
      expect(res.headers['content-disposition'])
        .to.equal('attachment; filename*=UTF-8\'\'apricot.jpg')
      expect(res.rawPayload.length)
        .to.equal(Number(res.headers['content-length']))
    })

    it('guesses the type of original photo files without one', async () => {
      api.respond({
        protocol: 'file',
        path: F.image.path('apricot.jpg')
      })
      let res = await api.get('/projects/foo/photos/1/original')

      expect(res.statusCode).to.equal(200)
      expect(res.headers['content-type']).to.equal('image/jpeg')
    })

    it('supports range and conditional requests', async () => {
      let url = '/projects/foo/photos/1/original'
      api.respond({ protocol: 'file', path: F.image.path('apricot.jpg') })

      let res = await api.app.inject({ url, headers: { range: 'bytes=0-9' } })
      expect(res.statusCode).to.equal(206)
      expect(res.rawPayload.length).to.equal(10)

      res = await api.app.inject({
        url,
        headers: { 'if-none-match': res.headers.etag }
      })
      expect(res.statusCode).to.equal(304)
    })

    it('responds with 404 for missing photo files', async () => {
      api.respond({
        protocol: 'file',
        path: F.image.path('missing.jpg'),
        mimetype: 'image/jpeg'
      })
      let res = await api.get('/projects/foo/photos/1/original')

      expect(res.statusCode).to.equal(404)
    })
  })
})
