import { version } from '#tropy/common/release.js'
import { tropy, xsd } from '#tropy/common/ns.js'
import { getExportItemIds, getExportItems } from '#tropy/selectors/export.js'
import { create } from '#tropy/common/selection.js'

const { state } = F

describe('Export Selectors', () => {
  describe('getExportItemIds', () => {
    it('selects passed-in ids only', () => {
      expect(getExportItemIds({}, { id: [42] })).to.eql([42])
    })

    describe('when there are items selected', () => {
      it('selects the visibly selected items in list order', () => {
        expect(
          getExportItemIds({
            nav: { select: { item: create([4, 2, 1]) } },
            qr: { items: [1, 3, 2] }
          })
        ).to.eql([1, 2])
      })

      it('selects selected items when no id given', () => {
        expect(
          getExportItemIds({ nav: { select: { item: create([23]) } }, qr: { items: [23] } })
        ).to.eql([23])
      })
    })

    describe('when there are no items selected', () => {
      it('selects all visible items when no id given', () => {
        expect(
          getExportItemIds({
            nav: { select: { item: create() } },
            qr: { items: [7] }
          })
        ).to.eql([7])
      })
    })
  })

  describe('getExportItems', () => {
    it('includes @context', () => {
      expect(getExportItems(state, { id: [1] }))
        .to.have.property('@context')
        .and.to.have.property('@version', 1.1)
    })

    it('includes @graph', () => {
      expect(getExportItems(state, { id: [1] }))
        .to.have.property('@graph')
        .and.to.have.length(1)
    })

    it('includes version', () => {
      expect(getExportItems(state, { id: [1] }))
        .to.have.property('version', version)
    })

    describe('the exported item', () => {
      let json
      let item

      before(() => {
        json = getExportItems(state, { id: [1] })
        item = json['@graph'][0]
      })

      it('includes tag names', () => {
        expect(item.tag).to.eql(
          state.items[1].tags.map(id => state.tags[id].name))
      })

      it('includes list paths', () => {
        expect(item.list).to.eql(['A list apart', 'A list apart/A\\/B'])
      })

      it('includes photos', () => {
        expect(item.photo).to.have.length(state.items[1].photos.length)
      })

      it('includes selection polygons as closed rings', () => {
        let photo = state.photos[state.items[1].photos[0]]
        let { x, y, width, height } = state.selections[photo.selections[0]]

        expect(JSON.parse(item.photo[0].selection[0].polygon)).to.eql([
          [x, y], [x + width, y], [x + width, y + height], [x, y + height], [x, y]
        ])
      })

      it('includes metadata', () => {
        expect(item.title).to.eql(
          state.metadata[1]['http://purl.org/dc/elements/1.1/title'].text)

        expect(json['@context']).to.have.property(
          'title',
          'http://purl.org/dc/elements/1.1/title')

        let photo = state.items[1].photos[0]

        expect(item.photo[0]).to.have.property(
          'dcterms:title',
          state.metadata[photo]['http://purl.org/dc/terms/title'].text)

        expect(json['@context'])
          .to.have.property('dcterms', 'http://purl.org/dc/terms/')

        expect(item.photo[0]).to.have.property(
          'http://example.org/title',
          state.metadata[photo]['http://example.org/title'].text)

        expect(item).to.have.property(
          'http://example.org/contrast',
          state.metadata[1]['http://example.org/contrast'].text)
      })
    })

    describe('metadata for built-in properties', () => {
      let value = { text: '[object Object]', type: xsd.string }
      let photoId = state.items[1].photos[0]
      let selectionId = state.photos[photoId].selections[0]
      let item, photo, selection

      const tropyKeys = (obj) => Object.keys(obj).filter(key =>
        key.startsWith('tropy:') || key.startsWith(tropy.BASE))

      before(() => {
        let metadata = {
          ...state.metadata,
          1: {
            ...state.metadata[1],
            [tropy.photo]: value,
            [tropy.template]: value,
            [tropy.x]: value
          },
          [photoId]: {
            ...state.metadata[photoId],
            [tropy.selection]: value,
            [tropy.width]: value
          },
          [selectionId]: {
            ...state.metadata[selectionId],
            [tropy.note]: value,
            [tropy.x]: value
          }
        }

        item = getExportItems({ ...state, metadata }, { id: [1] })['@graph'][0]
        photo = item.photo[0]
        selection = photo.selection[0]
      })

      it('are not exported', () => {
        expect(item.template).to.eql(state.items[1].template)
        expect(photo.width).to.eql(state.photos[photoId].width)
        expect(tropyKeys(photo)).to.be.empty

        expect(selection.x).to.eql(state.selections[selectionId].x)
        expect(selection).not.to.have.property('note')
        expect(tropyKeys(selection)).to.be.empty
      })

      it('are exported when not built-in for the subject', () => {
        expect(tropyKeys(item)).to.eql(['tropy:x'])
      })
    })
  })
})
