import { run } from '../../support/saga.js'
import { Save } from '#tropy/commands/selection/save.js'
import * as act from '#tropy/actions/index.js'

describe('Save selection', () => {
  const RECTANGLE = [[10, 20], [40, 20], [40, 50], [10, 50]]
  const TRIANGLE = [[5.4, 20], [40, 20], [25, 60]]

  let exec = (data, meta) => {
    let db = { transaction () {} }
    let cmd = new Save(act.selection.save({ id: 2, data }, meta), { db })

    let res = run(cmd.exec(), {
      state: {
        selections: {
          2: { id: 2, photo: 1, x: 10, y: 20, width: 30, height: 30,
            angle: 0, polygon: RECTANGLE }
        }
      }
    })

    return { cmd, db, ...res }
  }

  it('returns the saved data and restores the original on undo', () => {
    let { cmd, result } = exec({ angle: 90 })

    expect(result).to.eql({ id: 2, angle: 90 })
    expect(cmd.undo.payload).to.eql({ id: 2, data: { angle: 0 } })
    expect(cmd.meta).to.be.undefined
  })

  it('returns the rounded outline with its bounding box', () => {
    let { cmd, result } = exec({ polygon: TRIANGLE })

    expect(result).to.eql({
      id: 2,
      polygon: [[5, 20], [40, 20], [25, 60]],
      x: 5,
      y: 20,
      width: 35,
      height: 40
    })

    expect(cmd.undo.payload).to.eql({ id: 2, data: { polygon: RECTANGLE } })
  })

  it('asks for consolidation only if the outline has changed', () => {
    expect(exec({ polygon: TRIANGLE }).cmd.meta).to.eql({ consolidate: true })
    expect(exec({ polygon: RECTANGLE }).cmd.meta).to.be.undefined
  })
})
