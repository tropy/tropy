import { mock } from 'node:test'
import { runSaga } from 'redux-saga'
import { Consolidate } from '#tropy/commands/photo/consolidate.js'
import { Image } from '#tropy/image/image.js'
import * as act from '#tropy/actions/index.js'

describe('Consolidate photo', () => {
  describe('for selections', () => {
    const state = {
      photos: {
        1: { id: 1, selections: [2, 3] },
        5: { id: 5, selections: [6] }
      },
      selections: {
        2: { id: 2, photo: 1 },
        3: { id: 3, photo: 1 },
        6: { id: 6, photo: 5 }
      }
    }

    afterEach(() => {
      mock.restoreAll()
    })

    // Runs the command in redux-saga itself.
    let exec = async (open = ({ path }) => ({ path })) => {
      mock.method(Image, 'open', open)

      let puts = []
      let cache = { url: (_, photo) => photo.id, consolidate: mock.fn() }
      let cmd = new Consolidate(
        act.photo.consolidate([2, 3, 6], { type: 'selection' }),
        { cache })

      cmd.progress = function* () {}

      let result = await runSaga({
        dispatch: (action) => puts.push(action),
        getState: () => state
      }, () => cmd.exec()).toPromise()

      return { cache, cmd, puts, result }
    }

    it('renews the cached images of the given selections', async () => {
      let { cache, cmd, result } = await exec()

      expect(cache.consolidate.mock.calls.map(c => c.arguments)).to.eql([
        [2, { path: 1 }, { overwrite: true, selection: state.selections[2] }],
        [3, { path: 1 }, { overwrite: true, selection: state.selections[3] }],
        [6, { path: 5 }, { overwrite: true, selection: state.selections[6] }]
      ])

      expect(result).to.eql([2, 3, 6])
      expect(cmd.meta).to.eql({
        type: 'selection',
        selections: [2, 3, 6],
        consolidate: true
      })
    })

    it('never updates anything in the store', async () => {
      expect((await exec()).puts).to.be.empty
    })

    it('skips photos that cannot be opened', async () => {
      let { cache, result } = await exec(({ path }) => {
        if (path === 1) throw new Error('missing')
        return {}
      })

      expect(cache.consolidate.mock.calls).to.have.length(1)
      expect(result).to.eql([6])
    })
  })
})
