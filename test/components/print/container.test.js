import { EventEmitter } from 'node:events'
import { mock } from 'node:test'
import { setImmediate } from 'node:timers/promises'
import { act, render } from '@testing-library/react'
import ARGS, { update } from '#tropy/args.js'
import { PrintContainer } from '#tropy/components/print/container.js'
import { WindowContext } from '#tropy/components/window.js'

describe('PrintContainer', () => {
  let cache = ARGS.cache
  let idle, view, win

  beforeEach(() => {
    win = new EventEmitter()
    update({ cache: F.dir })
    idle = mock.method(window, 'requestIdleCallback', fn => fn())
  })

  afterEach(() => {
    view?.unmount()
    idle.mock.restore()
    update({ cache })
  })

  let print = (photos) => {
    let ready = Promise.withResolvers()
    win.send = mock.fn(ready.resolve)
    view = render(
      <WindowContext.Provider value={win}>
        <PrintContainer/>
      </WindowContext.Provider>)

    let pages = [2, 3].map(id => ({
      id,
      path: F.image.path('blue.jpg'),
      print: F.image.path('apricot.jpg'),
      width: 640,
      height: 480
    }))

    act(() => {
      let items = [{ id: 1, photos: pages }]
      win.emit('print', { items, photos, project: 'test' })
    })
    return ready.promise
  }

  it('waits for the remaining print image if one fails to decode', async () => {
    let last = Promise.withResolvers()
    let decoded = []
    let decode = mock.method(HTMLImageElement.prototype, 'decode', function () {
      decoded.push(this)
      return decoded.length === 1 ? Promise.reject(new Error()) : last.promise
    })

    try {
      let ready = print(true)
      await setImmediate()
      expect(win.send.mock.callCount()).to.equal(0)
      last.resolve()
      expect(await ready).to.equal('print:ready')
      expect(win.send.mock.callCount()).to.equal(1)
      expect(decoded).to.have.ordered.members(
        [...view.container.querySelectorAll('img')])
    } finally {
      decode.mock.restore()
    }
  })

  it('skips the original files when printing without photos', async () => {
    let image = mock.method(window, 'Image')
    try {
      expect(await print(false)).to.equal('print:ready')
      expect(image.mock.callCount()).to.equal(0)
    } finally {
      image.mock.restore()
    }
  })
})
