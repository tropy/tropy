import { SelectionLayer } from '#tropy/esper/selection.js'
import { ESPER } from '#tropy/constants/index.js'

describe('esper/SelectionLayer', () => {
  const large = { id: 1, x: 0, y: 0, width: 90, height: 90 }
  const small = { id: 2, x: 10, y: 10, width: 20, height: 20 }
  const medium = { id: 3, x: 5, y: 5, width: 50, height: 50 }

  it('puts smaller selections on top of larger ones', () => {
    let layer = new SelectionLayer()

    layer.sync({
      selections: [small, large, medium],
      tool: ESPER.TOOL.ARROW
    }, {})

    expect(layer.children.slice(0, 3).map(child => child.data.id))
      .to.eql([1, 3, 2])
  })

  it('keeps the hovered selection when the list changes', () => {
    let layer = new SelectionLayer()
    let tool = ESPER.TOOL.ARROW

    layer.sync({ selections: [large, small], tool }, {})
    layer.hovered = large.id
    expect(layer.children[0]).to.have.property('isHovered', true)

    layer.sync({ selections: [small], tool }, {})
    expect(layer.children[0]).to.have.property('isHovered', false)
  })
})
