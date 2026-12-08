import { Container } from 'pixi.js'
import { SelectionHandles } from '#tropy/esper/selection.js'
import { ESPER } from '#tropy/constants/index.js'

const { ARROW, PAN, SELECT } = ESPER.TOOL

describe('esper/SelectionHandles', () => {
  const triangle = {
    id: 1,
    x: 10,
    y: 20,
    width: 30,
    height: 30,
    polygon: [[10, 20], [40, 20], [25, 50]]
  }

  const sync = (props, state) => {
    let handles = new SelectionHandles()
    new Container().addChild(handles)

    handles.sync({
      selections: [triangle],
      tool: ARROW,
      ...props
    }, {
      activeSelection: 1,
      ...state
    })

    return handles
  }

  it('shows only the active selection', () => {
    expect(sync()).to.have.property('visible', true)
    expect(sync({}, { activeSelection: null })).to.have.property('visible', false)
    expect(sync({}, { activeSelection: 2 })).to.have.property('visible', false)
  })

  it('hides while a selection is entered or other tools are used', () => {
    expect(sync({ selection: triangle })).to.have.property('visible', false)
    expect(sync({ tool: PAN })).to.have.property('visible', false)
    expect(sync({}, { quicktool: PAN })).to.have.property('visible', false)
  })

  it('shows the bounding box for the arrow tool', () => {
    expect(sync()).to.have.property('mode', 'box')
  })

  it('shows vertices for the selection tool or with the alt key', () => {
    expect(sync({ tool: SELECT })).to.have.property('mode', 'vertices')
    expect(sync({}, { alt: true })).to.have.property('mode', 'vertices')
  })

  it('shows the vertices of a selection while it is drawn', () => {
    let handles = sync({ tool: SELECT }, { activeSelection: null })
    expect(handles).to.have.property('visible', false)

    handles.update({
      tool: SELECT,
      selection: { x: 40, y: 50, width: -30, height: -30 }
    })

    expect(handles).to.have.property('visible', true)
    expect(handles.getLocalBounds()).to.include({ minX: 7.5, maxY: 52.5 })

    handles.update()
    expect(handles).to.have.property('visible', false)
  })

  it('follows the active selection while it is reshaped', () => {
    let handles = sync()
    let reshape = { ...triangle, x: 50, polygon: [[50, 20], [80, 20], [65, 50]] }

    handles.update()
    let { minX, maxX } = handles.getLocalBounds()

    handles.update(undefined, reshape)
    expect(handles.getLocalBounds())
      .to.include({ minX: minX + 40, maxX: maxX + 40 })

    handles.update(undefined, { ...reshape, id: 2 })
    expect(handles.getLocalBounds()).to.include({ minX, maxX })
  })

  it('enlarges the hovered vertex', () => {
    let handles = sync({}, { alt: true })
    handles.update()
    let { minX, maxX } = handles.getLocalBounds()

    handles.hovered = 0
    handles.update()

    let bounds = handles.getLocalBounds()
    expect(bounds.minX).to.be.below(minX)
    expect(bounds.maxX).to.equal(maxX)
  })

  it('draws handles around the outline at a constant size', () => {
    for (let [state, margin] of [[{}, 4], [{ alt: true }, 2.5]]) {
      for (let zoom of [1, 2]) {
        let handles = sync({}, state)
        handles.parent.scale.set(zoom)
        handles.update()

        let { minX, minY, maxX, maxY } = handles.getLocalBounds()

        expect(minX).to.be.closeTo(10 - margin / zoom, 0.01)
        expect(minY).to.be.closeTo(20 - margin / zoom, 0.01)
        expect(maxX).to.be.closeTo(40 + margin / zoom, 0.01)
        expect(maxY).to.be.closeTo(50 + margin / zoom, 0.01)
      }
    }
  })
})
