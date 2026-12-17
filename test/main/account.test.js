import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { hostname } from 'node:os'
import { mock } from 'node:test'
import { shell } from 'electron'
import { AccountService, LinkRequest } from '#tropy/main/account.js'
import { TokenSet } from '#tropy/common/token-set.js'

describe('AccountService', () => {
  let app
  let account

  let tokens = {
    token_type: 'Bearer',
    expires_in: 3600,
    access_token: 'access',
    id_token: 'id',
    refresh_token: 'b4dc0de'
  }

  let withResponse = (status = 200, body = {}) =>
    async () => new Response(JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json' }
    })

  beforeEach(() => {
    app = {
      safe: {},
      state: {
        uuid: 'device'
      }
    }
    account = new AccountService(app)
    mock.method(globalThis, 'fetch', withResponse(401))
  })

  afterEach(() => {
    globalThis.fetch.mock?.restore()
  })

  describe('status', () => {
    it('returns linked: false without refresh token', () => {
      expect(account.status).to.have.property('linked', false)
    })

    it('returns linked: true with refresh token', () => {
      app.safe.account = { token: 'badc0de' }
      expect(account.status).to.have.property('linked', true)
    })

    it('does not expose the token itself', () => {
      app.safe.account = { token: 'badc0de' }
      expect(account.status).not.to.have.property('token')
    })
  })

  describe('link', () => {
    let openExternal

    let params = () =>
      new URL(openExternal.mock.calls.at(-1).arguments[0]).searchParams

    beforeEach(() => {
      openExternal = mock.method(shell, 'openExternal', async () => {})
    })

    afterEach(() => {
      openExternal.mock.restore()
    })

    it('opens the consent page in the browser', async () => {
      await account.link()

      expect(openExternal.mock.callCount()).to.equal(1)
      expect(Object.fromEntries(params())).to.include({
        response_type: 'code',
        client_id: 'tropy',
        code_challenge_method: 'S256',
        device_id: 'device',
        platform: process.platform
      })
      expect(params().get('device_name')).not.to.include(hostname())
      expect(account.status.request).to.eql({ error: null })
    })

    it('sends the verifier of the challenge', async () => {
      await account.link()
      let challenge = params().get('code_challenge')

      fetch.mock.mockImplementation(withResponse(200, tokens))
      await account.redeem('A1B2C-3D4E5')

      let body = JSON.parse(fetch.mock.calls[0].arguments[1].body)

      expect(body).to.include({
        grant_type: 'authorization_code',
        code: 'A1B2C-3D4E5',
        client_id: 'tropy'
      })
      expect(createHash('sha256').update(body.code_verifier).digest('base64url'))
        .to.equal(challenge)
    })

    it('uses a fresh challenge for each attempt', async () => {
      await account.link()
      let first = params().get('code_challenge')
      await account.link()

      expect(params().get('code_challenge')).not.to.equal(first)
    })

    it('ignores codes without a link request', async () => {
      expect(await account.redeem('A1B2C-3D4E5')).to.be.false
      expect(fetch.mock.callCount()).to.equal(0)
    })

    it('stores the token and ends the request on success', async () => {
      await account.link()
      fetch.mock.mockImplementation(withResponse(200, tokens))

      expect(await account.redeem('A1B2C-3D4E5')).to.be.true
      expect(app.safe.account).to.have.property('token', 'b4dc0de')
      expect(account.status).to.include({ linked: true, request: null })
    })

    it('keeps the request when a code is rejected', async () => {
      await account.link()
      fetch.mock.mockImplementation(withResponse(400, { error: 'invalid_grant' }))

      await assert.rejects(account.redeem('A1B2C-3D4E5'), { code: 'code' })

      expect(app.safe.account).to.be.undefined
      expect(account.status.request)
        .to.eql({ error: 'error.account.link.code' })
    })

    it('does not store incomplete tokens', async () => {
      await account.link()
      fetch.mock.mockImplementation(withResponse(200, { refresh_token: 'b4dc0de' }))

      await assert.rejects(account.redeem('A1B2C-3D4E5'), {
        message: 'error.account.link.unknown'
      })
      expect(app.safe.account).to.be.undefined
    })

    it('ends a newer request when an older code succeeds', async () => {
      fetch.mock.mockImplementation(withResponse(200, tokens))
      await account.link()
      let redeem = account.redeem('A1B2C-3D4E5')
      await account.link()

      expect(await redeem).to.be.true
      expect(account.status).to.include({ linked: true, request: null })
    })

    it('ends the request when cancelled', async () => {
      let listener = mock.fn()
      let request = await account.link()

      account.on('change', listener)
      request.cancel()

      expect(account.status.request).to.be.null
      expect(listener.mock.callCount()).to.equal(1)
      expect(await account.redeem('A1B2C-3D4E5')).to.be.false
    })

    it('settles link requests on timeout', async () => {
      let request = new LinkRequest(10)
      await once(request.signal, 'abort')
    })
  })

  describe('getAccessToken', () => {
    beforeEach(() => {
      app.safe.account = { token: 'b4dc0de' }
      fetch.mock.mockImplementation(withResponse(200, tokens))
    })

    it('refreshes when forced', async () => {
      await account.getAccessToken()
      await account.getAccessToken()
      expect(fetch.mock.callCount()).to.equal(1)

      await account.getAccessToken(true)
      expect(fetch.mock.callCount()).to.equal(2)
    })

    it('refreshes once for concurrent calls', async () => {
      await Promise.all([
        account.getAccessToken(true),
        account.getAccessToken(true)
      ])

      expect(fetch.mock.callCount()).to.equal(1)
    })
  })

  describe('refresh', () => {
    beforeEach(() => {
      app.safe.account = { token: 't-1' }
    })

    it('saves a rotated refresh token', async () => {
      let listener = mock.fn()
      account.on('change', listener)
      fetch.mock.mockImplementation(withResponse(200, { ...tokens, refresh_token: 't-2' }))

      await account.refresh()

      expect(app.safe.account).to.have.property('token', 't-2')
      expect(listener.mock.callCount()).to.equal(1)
    })

    it('keeps the refresh token when not rotated', async () => {
      let listener = mock.fn()
      account.on('change', listener)
      fetch.mock.mockImplementation(withResponse(200, { ...tokens, refresh_token: undefined }))

      await account.refresh()

      expect(app.safe.account).to.have.property('token', 't-1')
      expect(listener.mock.callCount()).to.equal(0)
    })

    it('reports a revoked link', async () => {
      let listener = mock.fn()
      account.on('revoked', listener)
      fetch.mock.mockImplementation(withResponse(400, { error: 'invalid_grant' }))

      await assert.rejects(account.refresh(), { code: 'token' })

      expect(app.safe.account).to.be.undefined
      expect(listener.mock.callCount()).to.equal(1)
    })

    it('ignores responses for a link that is gone', async () => {
      let response = Promise.withResolvers()
      fetch.mock.mockImplementation(() => response.promise)

      let refresh = account.refresh()
      app.safe.account = { token: 't-2' }
      response.resolve(await withResponse(400, { error: 'invalid_grant' })())

      await assert.rejects(refresh, { code: 'token' })
      expect(app.safe.account).to.have.property('token', 't-2')
    })
  })

  describe('start', () => {
    beforeEach(() => {
      fetch.mock.mockImplementation(withResponse(200, tokens))
    })

    afterEach(() => {
      account.stop()
    })

    it('refreshes when linked', () => {
      app.safe.account = { token: 't-1' }
      account.start()
      expect(fetch.mock.callCount()).to.equal(1)
    })

    it('does not refresh when unlinked', () => {
      account.start()
      expect(fetch.mock.callCount()).to.equal(0)
    })

  })

  describe('refreshIfStale', () => {
    it('refreshes only after maxAge', () => {
      app.safe.account = { token: 't-1' }
      account.tokenSet = new TokenSet(tokens)
      fetch.mock.mockImplementation(withResponse(200, tokens))

      account.refreshIfStale()
      expect(fetch.mock.callCount()).to.equal(0)

      account.tokenSet.timestamp -= 24 * 3600_000
      account.refreshIfStale()
      expect(fetch.mock.callCount()).to.equal(1)
    })
  })

  describe('post', () => {
    it('identifies the app version', async () => {
      await account.post('/token')

      let { headers } = fetch.mock.calls[0].arguments[1]
      expect(headers['user-agent']).to.match(/^Tropy\/\S+ \(\w+; \w+; \w+\)$/)
    })
  })

  describe('unlink', () => {
    it('posts to /revoke and clears the stored account', async () => {
      app.safe.account = { token: 't-1', username: 'ariadne' }
      fetch.mock.mockImplementation(withResponse(200))

      let result = await account.unlink()

      expect(result).to.be.true
      expect(app.safe.account).to.be.undefined
      expect(fetch.mock.callCount()).to.equal(1)
    })

    it('returns false and skips fetch when no account is linked', async () => {
      fetch.mock.mockImplementation(withResponse(200))
      let result = await account.unlink()

      expect(result).to.be.false
      expect(fetch.mock.callCount()).to.equal(0)
    })

    it('emits change only when an account was linked', async () => {
      let listener = mock.fn()
      account.on('change', listener)

      await account.unlink()
      expect(listener.mock.callCount()).to.equal(0)

      app.safe.account = { token: 't-1', username: 'ariadne' }
      fetch.mock.mockImplementation(withResponse(200))
      await account.unlink()
      expect(listener.mock.callCount()).to.equal(1)
    })
  })
})
