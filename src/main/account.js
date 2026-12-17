import { createHash, randomBytes } from 'node:crypto'
import { EventEmitter } from 'node:events'
import { platform } from 'node:process'
import { URL } from 'node:url'
import { shell } from 'electron'
import { createRemoteJWKSet } from 'jose/jwks/remote'
import { jwtVerify } from 'jose/jwt/verify'
import { AccountError } from '../common/error.js'
import { debug, info, warn } from '../common/log.js'
import { osName } from '../common/os.js'
import { authUrl, qualified, userAgent, version } from '../common/release.js'
import { TokenSet } from '../common/token-set.js'
import { dedupe } from '../common/util.js'
import { ipcServiceHandler } from './ipc.js'

const MIN = 60_000
const HOUR = 3600_000

export class LinkRequest {
  #ctrl = new AbortController()

  verifier = randomBytes(32).toString('base64url')
  error = null

  constructor (timeout = 10 * MIN) {
    this.signal = AbortSignal.any([
      this.#ctrl.signal,
      AbortSignal.timeout(timeout)
    ])
  }

  get challenge () {
    return createHash('sha256').update(this.verifier).digest('base64url')
  }

  cancel () {
    this.#ctrl.abort()
  }

  toJSON () {
    return { error: this.error }
  }
}

export class AccountService extends EventEmitter {
  #refreshTimer
  #removeIpcHandler
  #linkRequest = null

  clientId = 'tropy'

  constructor (app, baseUrl = authUrl) {
    super()
    this.app = app
    this.baseUrl = baseUrl
    this.jwks = createRemoteJWKSet(this.url('/.well-known/jwks.json'))
  }

  start () {
    this.#removeIpcHandler =
      ipcServiceHandler('account', (_, cmd, ...args) => {
        switch (cmd) {
          case 'link':
            return this.link().then(request => request.toJSON())
          case 'link.cancel':
            return this.#linkRequest?.cancel()
          case 'link.redeem':
            return this.redeem(...args)
          case 'unlink':
            return this.unlink(...args)
          case 'getAccessToken':
            return this.getAccessToken(...args)
          case 'profile':
            return this.profile(...args)
          default:
            throw new Error(`unsupported account command "${cmd}"`)
        }
      })

    this.refreshIfStale()
    this.#refreshTimer = setInterval(() => {
      this.refreshIfStale()
    }, HOUR).unref()
  }

  stop () {
    clearInterval(this.#refreshTimer)
    this.#removeIpcHandler?.()
  }

  refreshIfStale (maxAge = 24 * 3600) {
    if (this.app.safe?.account?.token && !(this.tokenSet?.age < maxAge)) {
      this.refresh().catch(err => {
        debug({ module: 'account', err }, 'refresh (timer) failed')
      })
    }
  }

  url (pathname = '') {
    return new URL(pathname, this.baseUrl)
  }

  async post (pathname, body, {
    headers = {},
    signal = AbortSignal.timeout(10_000),
    ...opts
  } = {}) {
    try {
      let res
      var url = this.url(pathname)

      if (body) {
        body = JSON.stringify(body)
        headers = {
          ...headers,
          'content-type': 'application/json'
        }
      }

      debug({ module: 'account', url, headers }, 'accessing auth server')

      res = await fetch(url, {
        ...opts,
        method: 'POST',
        body,
        headers: {
          ...headers,
          accept: 'application/json',
          'user-agent': userAgent
        },
        signal
      })

      if (!res.ok) {
        warn({
          module: 'account',
          status: res.status,
          url: res.url
        }, `response ${res.status} ${res.statusText}`)
      } else {
        debug({
          module: 'account',
          status: res.status,
          url: res.url
        }, `response ${res.status} ${res.statusText}`)
      }

      return res

    } catch (err) {
      warn({ module: 'account', err, url }, 'request failed')
      throw new AccountError('network', 'error.account.network', 'info', { cause: err })
    }
  }

  get status () {
    let account = this.app.safe?.account

    return {
      lastRefresh: this.tokenSet?.timestamp,
      linked: account?.token != null,
      request: this.#linkRequest?.toJSON() ?? null,
      url: this.baseUrl
    }
  }

  // Opens the consent page in the browser.
  // The code comes back by tropy:// link or typed in (redeem).
  async link () {
    this.#linkRequest?.cancel()
    let request = this.#linkRequest = new LinkRequest()

    request.signal.addEventListener('abort', () => {
      if (this.#linkRequest === request) {
        this.#linkRequest = null
        this.emit('change')
      }
    }, { once: true })

    this.emit('change')

    let url = this.url('/link/authorize')

    url.search = new URLSearchParams({
      response_type: 'code',
      client_id: this.clientId,
      code_challenge: request.challenge,
      code_challenge_method: 'S256',
      device_id: this.app.state.uuid,
      device_name: `${qualified.product} on ${osName}`,
      platform,
      version
    })

    info({ module: 'account' }, 'opening link request')
    await shell.openExternal(url.href)

    return request
  }

  // Redeems a code for the current link request.
  // Resolves with false without one: tropy:// links are ignored then.
  async redeem (code) {
    let request = this.#linkRequest

    if (request == null)
      return false

    request.error = null

    try {
      let res = await this.post('/token', {
        grant_type: 'authorization_code',
        code,
        code_verifier: request.verifier,
        client_id: this.clientId
      })

      if (!res.ok) {
        let { error } = await res.json().catch(() => ({}))

        throw (error === 'invalid_grant')
          ? new AccountError('code', 'error.account.link.code')
          : new AccountError(
            res.status,
            'error.account.link.unknown',
            (res.status >= 500 || res.status === 429) ? 'warning' : 'error')
      }

      let json = await res.json()
      let tokenSet = new TokenSet(json)

      if (!json.refresh_token)
        throw new AccountError('token', 'error.account.link.unknown')

      this.app.safe = {
        ...this.app.safe,
        account: {
          token: json.refresh_token
        }
      }

      this.tokenSet = tokenSet
      info({ module: 'account' }, 'linked')

      if (this.#linkRequest)
        this.#linkRequest.cancel()
      else
        this.emit('change')

      return true

    } catch (err) {
      warn({ module: 'account', err }, 'failed to redeem link code')

      let error = (err instanceof AccountError)
        ? err
        : new AccountError(
          'unknown',
          'error.account.link.unknown',
          'error',
          {cause: err})

      if (!request.signal.aborted) {
        request.error = error.message
        this.emit('change')
      }

      throw error
    }
  }

  async unlink () {
    let account = this.app.safe?.account

    delete this.app.safe?.account
    delete this.tokenSet

    try {
      if (account?.token) {
        return (await this.post('/revoke', {
          token: account.token,
          client_id: this.clientId
        })).ok
      }

      return false

    } finally {
      if (account != null) {
        this.emit('change')
      }
    }
  }

  refresh = dedupe(async () => {
    let account = this.app.safe?.account

    if (!account?.token) {
      throw new AccountError('token', 'error.account.profile.token')
    }

    let res = await this.post('/token', {
      grant_type: 'refresh_token',
      refresh_token: account.token
    })

    if (this.app.safe?.account?.token !== account.token)
      throw new AccountError('token', 'error.account.profile.token')

    if (res.status === 400) {
      let { error: code } = await res.json()

      if (code === 'invalid_grant') {
        delete this.app.safe?.account
        delete this.tokenSet
        this.emit('change')
        this.emit('revoked')
        throw new AccountError('token', 'error.account.profile.token')
      }
    }

    if (!res.ok) {
      throw new AccountError(
        res.status,
        'error.account.profile.http',
        (res.status >= 500 || res.status === 429) ? 'warning' : 'error')
    }

    let json = await res.json()
    let tokenSet = new TokenSet(json)

    // Update refresh token if the server sent one
    if (json.refresh_token && json.refresh_token !== account.token) {
      this.app.safe = {
        ...this.app.safe,
        account: {
          ...account,
          token: json.refresh_token
        }
      }
      this.emit('change')
    }

    this.tokenSet = tokenSet
    this.emit('refresh')
  })

  async getAccessToken (force = false) {
    if (force || !this.tokenSet?.fresh)
      await this.refresh()

    return this.tokenSet.toJSON()
  }

  async profile () {
    if (!this.tokenSet?.fresh)
      await this.refresh()

    try {
      let { payload } = await jwtVerify(this.tokenSet.idToken, this.jwks, {
        issuer: this.baseUrl,
        audience: this.clientId
      })

      return {
        email: payload.email,
        username: payload.preferred_username
      }
    } catch (err) {
      warn({ module: 'account', err }, 'failed to verify id token')
      throw new AccountError('id-token', 'error.account.profile.id_token')
    }
  }
}
