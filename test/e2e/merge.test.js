import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { describe, it } from 'node:test'
import { checkProject, fixture, tropy } from './support.js'

describe('merge items', () => {
  let project
  let items
  let modified

  const api = (path, options) =>
    tropy.api(`/projects/${project.urlId}${path}`, options)

  const merge = (id, body) =>
    api(`/items/${id}/merge`, { method: 'POST', body })

  it('imports three photos as three items', async () => {
    let res = await tropy.api('/projects', {
      method: 'POST',
      body: { path: tropy.path('Merge.tpy'), create: true, name: 'Merge' }
    })
    project = res.body

    res = await api('/import', {
      method: 'POST',
      body: {
        files: ['apricot.jpg', 'blue.jpg', 'sand.jpg']
          .map(name => fixture('images', name))
      }
    })

    assert.equal(res.status, 201)
    assert.equal(res.body.length, 3)

    items = []
    for (let id of res.body)
      items.push((await api(`/items/${id}`)).body)
  })

  it('tags two of the items', async () => {
    for (let [item, tag] of [[items[0], 'A'], [items[2], 'C']]) {
      let res = await api('/tags', {
        method: 'POST',
        body: { name: tag, items: [item.id] }
      })
      assert.equal(res.status, 201)
    }
  })

  it('merges the items into the first item', async () => {
    let [a, b, c] = items
    let res = await merge(a.id, { items: [c.id, b.id] })

    assert.equal(res.status, 200)
    assert.equal(res.body.id, a.id)
    assert.deepEqual(res.body.photos, [...a.photos, ...c.photos, ...b.photos])
    assert.equal(res.body.tags.length, 2)
    assert.ok(new Date(res.body.modified) > new Date(a.modified))
    modified = res.body.modified
  })

  it('finds only the merged item', async () => {
    let res = await api('/items')
    assert.deepEqual(res.body.map(item => item.id), [items[0].id])
  })

  it('refuses to merge merged or unknown items', async () => {
    let [a, b] = items

    assert.equal((await merge(a.id, { items: [b.id] })).status, 404)
    assert.equal((await merge(b.id, { items: [a.id] })).status, 404)
    assert.equal((await merge(a.id, { items: [a.id] })).status, 400)
  })

  it('closes the project', async () => {
    let res = await api('/close', { method: 'POST' })
    assert.equal(res.status, 200)
  })

  it('leaves the merged item in a sound project file', () => {
    let db = new DatabaseSync(project.path, { readOnly: true })

    try {
      let photos = db.prepare(
        'SELECT DISTINCT item_id AS id FROM photos').all()
      assert.deepEqual(photos.map(p => p.id), [items[0].id])

      // Closing the project prunes the merged items.
      let { n } = db.prepare('SELECT count(*) AS n FROM items').get()
      assert.equal(n, 1)

      let row = db.prepare(
        'SELECT modified FROM subjects WHERE id = ?').get(items[0].id)
      assert.equal(row.modified, modified)
    } finally {
      db.close()
    }

    assert.deepEqual(checkProject(project.path), [])
  })
})
