import { mock } from 'node:test'
import { ProtocolHandler } from '#tropy/main/protocol.js'

describe('ProtocolHandler', () => {
  let base = 'tropy://project/Krak%C3%B3w%20Atlas'
  let win, app, proto

  beforeEach(() => {
    win = {}

    app = {
      account: {
        redeem: mock.fn(async () => true)
      },
      dispatch: mock.fn(),
      showAboutWindow: mock.fn(),
      showPreferencesWindow: mock.fn(),
      wm: {
        current: () => null,
        rsvp: mock.fn(async () => ({ payload: {} }))
      },
      pm: {
        openByUrlId: mock.fn(async (id) =>
          (id === 'Kraków Atlas' || id === 'current') ?
            { win, project: { path: '/Kraków Atlas.tropy' } } :
            null),
        get: mock.fn(() => ({ path: '/Kraków Atlas.tropy' })),
        describe: (path) => ({ path }),
        pick: mock.fn(async () => null),
        show: mock.fn()
      }
    }

    proto = new ProtocolHandler(app)
  })

  it('documents routes with distinct param and query names', () => {
    for (let route of proto.routes) {
      let params = Object.keys(route.params?.properties ?? {})
      let query = Object.keys(route.query?.properties ?? {})

      expect(route).to.include.keys('operationId', 'summary', 'url')
      expect(params.filter(name => query.includes(name))).to.be.empty
    }

    expect(proto.routes.map(route => route.url)).to.include.members([
      'tropy://project[/{urlId}]',
      'tropy://project/{urlId}/items',
      'tropy://project/{urlId}/items/{item}[/{photo}][/{selection}]',
      'tropy://prefs'
    ])
  })

  it('opens projects and returns them', async () => {
    for (let url of [base, 'tropy://project', 'tropy://Project/Krak%C3%B3w%20Atlas']) {
      expect(await proto.handle(url), url)
        .to.eql({ path: '/Kraków Atlas.tropy' })
    }
  })

  it('opens items in the project window', async () => {
    for (let [url, payload] of [
      ['/items/41', { id: 41 }],
      ['/items/41/3', { id: 41, photo: 3 }],
      ['/items/41/3/7', { id: 41, photo: 3, selection: 7 }]
    ]) {
      await proto.handle(base + url)

      let [target, action] = app.wm.rsvp.mock.calls.at(-1).arguments
      expect(target).to.equal(win)
      expect(action.name, url).to.equal('nav.open.item')
      expect(action.payload, url).to.deep.include(payload)
    }

    app.wm.rsvp.mock.mockImplementation(async () => {
      throw new Error('photo 3 is not in item 41')
    })

    let err = await proto.handle(base + '/items/41/3').catch(e => e)
    expect(err).to.have.property('status', 404)
  })

  it('navigates within the project window', async () => {
    for (let [url, name, payload] of [
      ['/items', 'nav.show', { view: { name: 'project' }, query: '', tags: [] }],
      ['/items?q=Map', 'nav.show', { query: 'Map', tags: [] }],
      ['/lists/3', 'nav.show', {
        view: { name: 'list', id: 3 }, query: '', tags: []
      }],
      ['/tags/5', 'nav.show', {
        view: { name: 'project' }, tags: [5], query: ''
      }],
      ['/trash', 'nav.show', { view: { name: 'trash' }, query: '', tags: [] }]
    ]) {
      await proto.handle(base + url)

      let [action, target] = app.dispatch.mock.calls.at(-1).arguments
      expect(action.name, url).to.equal(name)
      expect(action.payload, url).to.deep.include(payload)
      expect(target).to.equal(win)
    }
  })

  it('passes the agent on, the protocol by default', async () => {
    await proto.handle(base + '/items?q=Map')
    expect(app.dispatch.mock.calls.at(-1).arguments[0].meta)
      .to.include({ agent: 'tropy-url' })

    await proto.handle(base + '/items/41', { agent: 'claude' })
    expect(app.wm.rsvp.mock.calls.at(-1).arguments[1].meta)
      .to.include({ agent: 'claude', silent: true })
  })

  it('passes no agent for urls opened in Tropy (e.g. note links)', async () => {
    await proto.handleRequest(base + '/items?q=Map', { agent: null })
    expect(app.dispatch.mock.calls.at(-1).arguments[0].meta)
      .to.have.property('agent', null)
  })

  it('shows app windows', async () => {
    for (let [url, method] of [
      ['tropy://prefs', 'showPreferencesWindow'],
      ['tropy://preferences', 'showPreferencesWindow'],
      ['tropy://about', 'showAboutWindow'],
      ['tropy://About', 'showAboutWindow'],
      ['tropy://version', 'showAboutWindow']
    ]) {
      let count = app[method].mock.callCount()

      expect(await proto.handle(url), url).to.be.null
      expect(app[method].mock.callCount(), url).to.equal(count + 1)
    }
  })

  it('rejects unknown projects unless prompted', async () => {
    let err = await proto.handle('tropy://project/other').catch(e => e)
    expect(err).to.have.property('status', 404)

    expect(await proto.handle('tropy://project/other', { prompt: true }))
      .to.be.null
    expect(app.pm.pick.mock.callCount()).to.equal(1)

    app.pm.openByUrlId.mock.mockImplementation(async () => null)

    expect(await proto.handle('tropy://project', { prompt: true }))
      .to.be.null
    expect(app.pm.show.mock.callCount()).to.equal(1)
  })

  it('reports failures to open projects', async () => {
    app.pm.openByUrlId.mock.mockImplementation(async () => {
      throw new Error('corrupt')
    })
    let err = await proto.handle(base).catch(e => e)
    expect(err).to.include({ status: 500, message: 'corrupt' })
  })

  it('rejects invalid and unknown urls', async () => {
    for (let [url, status] of [
      ['nope', 400],
      ['http://project/x', 400],
      ['tropy://project/x/items/0/3', 400],
      ['tropy://project/x/items/a/3', 400],
      ['tropy://project/%E0%A4%A', 400],
      ['tropy://project?urlId=x', 400],
      ['tropy://project/x/items?foo=1', 400],
      ['tropy://about?x=1', 400],
      [`tropy://project/x/items?q=${'x'.repeat(1025)}`, 400],
      ['tropy://project/x/notes/1', 404],
      ['tropy://project/x/', 404],
      ['tropy://prefs/x', 404],
      ['tropy://nothing', 404]
    ]) {
      let err = await proto.handle(url).catch(e => e)
      expect(err, url).to.have.property('status', status)
    }

    expect(app.pm.openByUrlId.mock.callCount()).to.equal(0)
  })

  describe('account links', () => {
    let url = 'tropy://account/link?code=A1B2C-3D4E5'

    it('redeems codes from links the user opened', async () => {
      await proto.handleRequest(url)

      expect(app.account.redeem.mock.calls[0].arguments).to.eql(['A1B2C-3D4E5'])
      expect(app.showPreferencesWindow.mock.calls[0].arguments)
        .to.eql([{ pane: 'account' }])
    })

    it('stays in the background without a link request', async () => {
      app.account.redeem.mock.mockImplementation(async () => false)
      await proto.handleRequest(url)

      expect(app.showPreferencesWindow.mock.callCount()).to.equal(0)
    })

    it('is hidden from the API', async () => {
      let err = await proto.handle(url).catch(e => e)

      expect(err).to.have.property('status', 404)
      expect(app.account.redeem.mock.callCount()).to.equal(0)
      expect(proto.routes.map(route => route.url))
        .not.to.include('tropy://account/link')
    })

    it('rejects malformed codes', async () => {
      let err = await proto.handle('tropy://account/link?code=nope', { hidden: true })
        .catch(e => e)

      expect(err).to.have.property('status', 400)
      expect(app.account.redeem.mock.callCount()).to.equal(0)
    })
  })
})
