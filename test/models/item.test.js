import { mkprojtmp } from '../support/project.js'
import item from '#tropy/models/item.js'
import metadata from '#tropy/models/metadata.js'
import tag from '#tropy/models/tag.js'
import list from '#tropy/models/list.js'
import * as datatype from '#tropy/common/datatype.js'
import { parse } from '#tropy/common/search.js'
import { contributors, membership } from '#tropy/common/matches.js'

const TEMPLATE = 'https://tropy.org/v1/templates/generic'
const TITLE = 'http://purl.org/dc/elements/1.1/title'

describe('models/item', () => {
  let tpy = mkprojtmp('item.tpy', { name: 'Items' })

  describe('search', () => {
    let db
    let ids

    beforeEach(async () => {
      db = tpy.current.db
      ids = []

      for (let text of [
        'Letter from O\'Brien, 1990-12-03',
        'foo-bar baz.',
        'Box 3: Folder 12'
      ]) {
        let { id } = await item.create(db, TEMPLATE)
        await metadata.update(db, {
          id,
          data: { [TITLE]: { text, type: datatype.text } }
        })
        ids.push(id)
      }
    })

    // The term lists of a query (see models/item.js: term).
    const lists = async (query) => {
      let tags = Object.fromEntries((await db.all(
        'SELECT tag_id AS id, name FROM tags')).map(t => [t.id, t]))

      return Promise.all(parse(query).terms.map(term =>
        item.term(db, term, tags)))
    }

    // Lookups as selectSubjects builds them from state:
    // trashed photos map to nothing.
    const lookups = async () => {
      let { max } = await db.get('SELECT max(id) AS max FROM subjects')
      let itemOf = new Int32Array(max + 1)
      let photoOf = new Int32Array(max + 1)

      for (let { id } of await db.all('SELECT id FROM items'))
        itemOf[id] = id

      for (let { id, item } of await db.all(`
        SELECT id, item_id AS item FROM photos
          WHERE id NOT IN (SELECT id FROM trash)`)) {
        itemOf[id] = item
        photoOf[id] = id
      }

      let notes = {}
      for (let { note, id } of await db.all(
        'SELECT note_id AS note, id FROM notes'))
        notes[note] = id

      return { itemOf, photoOf, subjectOfNote: (note) => notes[note] ?? 0 }
    }

    // The items matching a query: its terms combined per item.
    const search = async (query) => {
      let all = (await db.all('SELECT id FROM items ORDER BY id'))
        .map(({ id }) => id)
      let l = await lists(query)
      return (l.length === 0) ? [] : membership(all, l, await lookups())
    }

    // The contributors of an item for a query.
    const contribute = async (query, id) => {
      let { photos, notes } =
        contributors([id], await lists(query), await lookups())
      return { photos: [...photos], notes: [...notes] }
    }

    it('treats user input as terms, not FTS5 syntax', async () => {
      expect(await search('1990-12')).to.eql([ids[0]])
      expect(await search('O\'Brien')).to.eql([ids[0]])
      expect(await search('foo-bar')).to.eql([ids[1]])
      expect(await search('baz.')).to.eql([ids[1]])
      expect(await search('box 3:')).to.eql([ids[2]])
      expect(await search('(OR')).to.eql([])
    })

    it('matches bare terms as prefixes and phrases exactly', async () => {
      expect(await search('lett bri')).to.eql([ids[0]])
      expect(await search('"lett"')).to.eql([])
      expect(await search('"letter from"')).to.eql([ids[0]])
      expect(await search('"from letter"')).to.eql([])
      expect(await search('"folder 1')).to.eql([ids[2]])
    })

    it('matches terms per item, across fields and tags', async () => {
      let { id } = await tag.create(db, { name: 'World_War' })
      await item.tags.add(db, { id: [ids[2]], tag: id })

      expect(await search('box war')).to.eql([ids[2]])
      expect(await search('folder ld_wa')).to.eql([ids[2]])
      expect(await search('box letter')).to.eql([])
      expect(await search('wor_d')).to.eql([])
    })

    it('matches scoped terms in their scope only', async () => {
      let { id } = await tag.create(db, { name: 'Boxes' })
      await item.tags.add(db, { id: [ids[0]], tag: id })

      expect(await search('tag:box')).to.eql([ids[0]])
      expect(await search('meta:box')).to.eql([ids[2]])
      expect(await search('tr:box')).to.eql([])
      expect(await search('note:box')).to.eql([])
      expect(await search('meta:box tag:box')).to.eql([])
    })

    it('matches tag names regardless of case and diacritics', async () => {
      let { id } = await tag.create(db, { name: 'École' })
      await item.tags.add(db, { id: [ids[1]], tag: id })

      expect(await search('tag:école')).to.eql([ids[1]])
      expect(await search('tag:ECOLE')).to.eql([ids[1]])
    })

    it('accepts long queries', async () => {
      let words = Array.from({ length: 600 }, (_, i) => `w${i}`)

      expect(await search('box BOX '.repeat(300))).to.eql([ids[2]])
      expect(await search(words.join(' '))).to.eql([])
    })

    it('matches without stemming, ignoring diacritics', async () => {
      let { id } = await item.create(db, TEMPLATE)
      await metadata.update(db, {
        id,
        data: { [TITLE]: { text: 'Lettres du café', type: datatype.text } }
      })

      expect(await search('cafe')).to.eql([id])
      expect(await search('"lettre"')).to.eql([])
      expect(await search('"lettres"')).to.eql([id])
    })

    it('derives the photos and notes that contribute', async () => {
      await db.exec(`
        INSERT INTO subjects (id) VALUES (101), (102);
        INSERT INTO images (id) VALUES (101), (102);
        INSERT INTO photos (id, item_id, path, mimetype, checksum)
          VALUES (101, ${ids[2]}, 'a', 'image/jpeg', 'a'),
            (102, ${ids[2]}, 'b', 'image/jpeg', 'b');
        INSERT INTO notes (note_id, id, text, state, deleted)
          VALUES (7, 101, 'zebra', '{}', NULL),
            (8, 101, 'zebu', '{}', datetime('now')),
            (9, 102, 'zebrafish', '{}', NULL);
        INSERT INTO trash (id) VALUES (102);`)

      // Not the deleted note, nor the note of the trashed photo.
      expect(await contribute('zeb', ids[2]))
        .to.eql({ photos: [101], notes: [7] })
      expect(await contribute('note:zeb', ids[2]))
        .to.eql({ photos: [101], notes: [7] })
      expect(await contribute('meta:zeb', ids[2]))
        .to.eql({ photos: [], notes: [] })

      // The item's own metadata matches but contributes nothing.
      expect(await search('box zebra')).to.eql([ids[2]])
      expect(await contribute('box zebra', ids[2]))
        .to.eql({ photos: [101], notes: [7] })

      expect(await lists(' ')).to.eql([])
    })

    it('returns list items in list order, ties by id', async () => {
      let { id } = await list.create(db, { name: 'List' })
      await list.items.add(db, id, ids)
      await db.run(
        'UPDATE list_items SET added = ? WHERE id = ?', '2026-01-02', ids[0])
      await db.run(
        'UPDATE list_items SET added = ? WHERE id != ?', '2026-01-01', ids[0])

      expect((await item.list(db, id, {})).items)
        .to.eql([ids[1], ids[2], ids[0]])
    })

    it('finds the given items with every tag', async () => {
      let a = await tag.create(db, { name: 'A' })
      let b = await tag.create(db, { name: 'B' })
      await item.tags.add(db, { id: [ids[0], ids[1]], tag: a.id })
      await item.tags.add(db, { id: [ids[1], ids[2]], tag: b.id })

      expect((await item.find(db, { ids: ids.slice(1), tags: [a.id] })).items)
        .to.eql([ids[1]])
      expect((await item.find(db, { ids, tags: [a.id, b.id] })).items)
        .to.eql([ids[1]])
    })

    it('finds trashed items with every tag', async () => {
      let a = await tag.create(db, { name: 'A' })
      await item.tags.add(db, { id: [ids[0], ids[1]], tag: a.id })
      await item.delete(db, [ids[1], ids[2]])

      expect((await item.trash(db, {})).items).to.have.members(ids.slice(1))
      expect((await item.trash(db, { tags: [a.id] })).items).to.eql([ids[1]])
    })

    it('finds unlisted items by their live memberships', async () => {
      let a = await list.create(db, { name: 'A' })
      let b = await list.create(db, { name: 'B' })
      await list.items.add(db, a.id, [ids[0]])
      await list.items.add(db, b.id, [ids[0], ids[1]])
      await list.items.remove(db, b.id, [ids[0], ids[1]])

      expect((await item.unlisted(db, {})).items).to.have.members(ids.slice(1))
    })

    it('sets tags across items', async () => {
      let a = (await tag.create(db, { name: 'a' })).id
      let b = (await tag.create(db, { name: 'b' })).id
      await item.tags.set(db, [
        { id: ids[0], tag: a },
        { id: ids[1], tag: a },
        { id: ids[1], tag: b }
      ])

      expect((await item.all(db, { tags: [a] })).items).to.have.members(ids.slice(0, 2))
      expect((await item.all(db, { tags: [a, b] })).items).to.eql([ids[1]])
    })

    it('ignores duplicate tags', async () => {
      let { id } = await tag.create(db, { name: 'Dup' })
      await item.tags.add(db, { id: [ids[1]], tag: id })

      expect((await item.all(db, { tags: [id, id] })).items).to.eql([ids[1]])
    })

    it('seeds all items in case-insensitive order, empty last', async () => {
      let { id } = await item.create(db, TEMPLATE)

      expect(await item.seed(db, { column: TITLE, asc: true }))
        .to.eql([ids[2], ids[1], ids[0], id])
      expect(await item.seed(db, { column: TITLE, asc: false }))
        .to.eql([ids[0], ids[1], ids[2], id])
    })
  })

  // Removing items from a list keeps their rows (soft delete).
  describe('when removed from a list', () => {
    let db, a, b, lid

    beforeEach(async () => {
      db = tpy.current.db
      a = (await item.create(db, TEMPLATE)).id
      b = (await item.create(db, TEMPLATE)).id
      lid = (await list.create(db, { name: `List ${a}` })).id

      await list.items.add(db, lid, [a, b])
      await list.items.remove(db, lid, [a])
    })

    let listed = async () => (await item.list(db, lid, {})).items

    it('loads without the list', async () => {
      expect((await item.load(db, [a]))[a].lists).to.eql([])
    })

    it('duplicates without the list', async () => {
      expect((await item.dup(db, a)).lists).to.eql([])
    })

    it('adds again in the old position', async () => {
      await db.run(
        'UPDATE list_items SET added = ? WHERE id = ?', '2026-01-01', a)

      let c = (await item.create(db, TEMPLATE)).id

      expect((await list.items.add(db, lid, [a, b, c])).items)
        .to.have.members([a, c])
      expect(await listed()).to.eql([a, b, c])
    })

    it('merges into the list of the other item', async () => {
      let items = await item.load(db, [a, b])
      let m = await item.merge(db, items[a], [items[b]], {})

      expect(m.lists).to.eql([lid])
      expect(await listed()).to.eql([a])

      // Undo the merge, then the removal.
      await item.split(db, a, [items[b]], {}, m.lists, m.tags)
      expect(await listed()).to.eql([b])

      await list.items.restore(db, lid, [a])
      expect(await listed()).to.have.members([a, b])
    })
  })

  describe('merge', () => {
    const DATE = 'http://purl.org/dc/elements/1.1/date'
    const value = (text) => ({ text, type: datatype.text })

    let db, a, b, c

    beforeEach(async () => {
      db = tpy.current.db
      ;[a, b, c] = await Promise.all([
        { [TITLE]: value('A') },
        { [TITLE]: value('B'), [DATE]: value('1900') },
        { [DATE]: value('2000') }
      ].map(async (data) => {
        let { id } = await item.create(db, TEMPLATE)
        await metadata.update(db, { id, data })
        return id
      }))
    })

    const merge = async (timestamp) => {
      let items = await item.load(db, [a, b, c])
      let md = await metadata.load(db, [a, b, c])
      return item.merge(db, items[a], [items[b], items[c]], md, timestamp)
    }

    it('keeps the target\'s values and fills in the others\' in order', async () => {
      await merge()

      expect((await metadata.load(db, [a]))[a]).to.deep.include({
        [TITLE]: value('A'),
        [DATE]: value('1900')
      })
    })

    it('adds the others\' tags and touches the target', async () => {
      let t1 = (await tag.create(db, { name: `t1 ${a}` })).id
      let t2 = (await tag.create(db, { name: `t2 ${a}` })).id
      await item.tags.set(db, [
        { id: a, tag: t1 },
        { id: b, tag: t1 },
        { id: c, tag: t2 }
      ])

      let timestamp = Date.parse('2030-01-01T00:00:00Z')
      await merge(timestamp)

      let merged = (await item.load(db, [a]))[a]
      expect(merged.tags).to.have.members([t1, t2])
      expect(merged.modified.getTime()).to.equal(timestamp)
    })
  })

  describe('prune', () => {
    it('destroys items trashed before since, or all if none', async () => {
      let db = tpy.current.db
      let { id } = await item.create(db, TEMPLATE)
      await item.delete(db, [id])

      expect(await item.prune(db)).to.eql([])
      expect(await item.prune(db, false)).to.eql([id])
    })
  })
})
