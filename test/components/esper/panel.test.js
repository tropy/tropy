import { act, getByText } from '@testing-library/react'
import { render, inWindowContext, messages } from '../../support/react.js'
import { Esper } from '#tropy/components/esper/esper.js'
import { EsperPanel } from '#tropy/components/esper/panel.js'
import { FILTERS } from '#tropy/esper/photo.js'

const original = { angle: 0, mirror: false, ...FILTERS }

describe('Image adjustments', () => {
  it('copies edits without EXIF orientation or crop geometry', () => {
    let photo = {
      ...original, id: 1, width: 240, height: 180,
      protocol: 'file', mimetype: 'image/tiff', orientation: 6
    }
    let edits = { ...original, angle: 90, mirror: true, contrast: 20 }
    let selection = { id: 2, x: 3, y: 4, width: 100, height: 120, ...edits }
    let saves = []
    let onChange = (payload, meta) => saves.push([payload, meta])
    let viewer = new Esper({ photo, selection, onChange })
    viewer.state = Esper.getDerivedStateFromProps(viewer.props, { isVisible: true })

    expect(viewer.state.angle).to.equal(180)
    expect(viewer.imageAdjustments).to.eql(edits)
    viewer.handlePasteAdjustments(original)

    let target = new Esper({ photo, onChange })
    target.state = Esper.getDerivedStateFromProps(target.props, { isVisible: true })
    target.handlePasteAdjustments(viewer.imageAdjustments)

    expect(saves).to.eql([
      [{ selection: { id: 2, data: original } }, { history: 'add' }],
      [{ photo: { id: 1, data: edits } }, { history: 'add' }]
    ])
  })
})

describe('EsperPanel', () => {
  it('keeps a snapshot of the edits across image changes', () => {
    let edits = { ...original, angle: 90, mirror: true, contrast: 12, negative: true }
    let copies = 0
    let pastes = []
    let panel = (adjustments, props) => (
      <EsperPanel
        adjustments={adjustments}
        isVisible
        onCopy={() => { copies++ }}
        onPaste={data => pastes.push(data)}
        {...props}/>
    )

    let { element, rerender } = render(panel(edits), inWindowContext)
    let copy = getByText(element(), messages['esper.panel.copy'])
    let paste = getByText(element(), messages['esper.panel.paste'])
    let revert = getByText(element(), messages['esper.panel.revert'])

    expect(paste.disabled).to.be.true
    expect(revert.disabled).to.be.false
    act(() => { copy.click() })
    expect(copies).to.equal(1)
    expect(paste.disabled).to.be.true

    rerender(panel({ ...edits, contrast: 24 }))
    expect(paste.disabled).to.be.false
    rerender(panel(original))
    expect(revert.disabled).to.be.true
    act(() => { paste.click() })
    expect(pastes).to.eql([edits])

    rerender(panel({ ...edits }))
    expect(paste.disabled).to.be.true

    for (let props of [{ isDisabled: true }, { isVisible: false }]) {
      rerender(panel(original, props))
      expect(copy.disabled).to.be.true
      expect(paste.disabled).to.be.true
    }
  })
})
