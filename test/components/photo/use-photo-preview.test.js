import { mock } from 'node:test'
import { act, renderHook } from '@testing-library/react'
import { Provider } from 'react-redux'
import { createPhotoStore } from './store.js'
import { selectCursorPhoto } from '#tropy/slices/nav/selectors.js'
import { WindowContext } from '#tropy/components/window.js'
import { usePhotoPreview } from '#tropy/components/photo/use-photo-preview.js'

describe('usePhotoPreview', () => {
  let store, quicklook, preview

  beforeEach(() => {
    quicklook = { isVisible: false, show: mock.fn() }

    store = createPhotoStore({ photos: [11, 12, 13], current: 11 })

    preview = renderHook(() => usePhotoPreview(), {
      wrapper: ({ children }) => (
        <Provider store={store}>
          <WindowContext.Provider value={{ quicklook }}>
            {children}
          </WindowContext.Provider>
        </Provider>
      )
    }).result.current
  })

  let photo = () => selectCursorPhoto(store.getState())?.id

  it('shows quicklook', () => {
    preview(1)
    expect(quicklook.show.mock.callCount()).to.equal(1)
    expect(photo()).to.equal(11)
  })

  it('cycles through the photos while visible', () => {
    quicklook.isVisible = true

    act(() => { preview(1) })
    expect(photo()).to.equal(12)

    act(() => { preview(-1) })
    act(() => { preview(-1) })
    expect(photo()).to.equal(13)
  })
})
