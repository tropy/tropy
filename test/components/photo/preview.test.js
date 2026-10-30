import { mock } from 'node:test'
import { act, render } from '@testing-library/react'
import { Provider } from 'react-redux'
import { createStore } from '../../support/react.js'
import { create } from '#tropy/common/selection.js'
import nav from '#tropy/slices/nav/index.js'
import { QuickLook } from '#tropy/components/quicklook.js'
import { WindowContext } from '#tropy/components/window.js'
import { PhotoPreview } from '#tropy/components/photo/preview.js'

describe('PhotoPreview', () => {
  it('previews the selected photo with rotation and adjustments', async () => {
    let root = document.implementation.createHTMLDocument().body
    let win = { quicklook: { open: () => root, resize: mock.fn() } }

    let store = createStore({
      items: { 1: { id: 1, photos: [1], tags: [], lists: [] } },
      photos: {
        1: {
          id: 1,
          item: 1,
          selections: [],
          notes: [],
          filename: 'a.jpg',
          path: '/a.jpg',
          angle: 90,
          width: 400,
          height: 300,
          brightness: 10,
          negative: true
        }
      },
      qr: { items: [1] },
      nav: {
        ...nav(undefined, {}),
        select: {
          ...nav(undefined, {}).select,
          item: create([1]),
          photo: create([1])
        }
      }
    })

    await act(async () => {
      render(
        <Provider store={store}>
          <WindowContext.Provider value={win}>
            <QuickLook>
              <PhotoPreview/>
            </QuickLook>
          </WindowContext.Provider>
        </Provider>)
    })

    let [size] = win.quicklook.resize.mock.calls.at(-1).arguments
    let html = root.innerHTML

    expect(size).to.eql({ width: 300, height: 400 })
    expect(html).to.include('<h1 class="quicklook-title">a.jpg</h1>')
    expect(html).to.include('filter: brightness(1.1) invert(1)')
  })
})
