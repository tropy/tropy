import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { describe, it } from 'node:test'
import { checkProject, fixture, tropy } from './support.js'

describe('explode an item', () => {
  let project
  let item
  let modified

  const api = (path, options) =>
    tropy.api(`/projects/${project.urlId}${path}`, options)

  const explode = (id, body = {}) =>
    api(`/items/${id}/explode`, { method: 'POST', body })

  it('imports a multi-page TIFF as one item', async () => {
    let res = await tropy.api('/projects', {
      method: 'POST',
      body: { path: tropy.path('Explode.tpy'), create: true, name: 'Explode' }
    })
    project = res.body

    res = await api('/import', {
      method: 'POST',
      body: { files: [fixture('images', 'pastels.tif')] }
    })
    assert.equal(res.status, 201)

    item = (await api(`/items/${res.body[0]}`)).body
    assert.ok(item.photos.length > 2)
  })

  it('tags the item', async () => {
    let res = await api('/tags', {
      method: 'POST',
      body: { name: 'Pastels', items: [item.id] }
    })
    assert.equal(res.status, 201)
    item = (await api(`/items/${item.id}`)).body
  })

  it('moves a photo to a new item', async () => {
    let [, photo] = item.photos
    let res = await explode(item.id, { photos: [photo] })

    assert.equal(res.status, 201)
    assert.deepEqual(res.body.item.photos, item.photos.filter(p => p !== photo))
    assert.equal(res.body.items.length, 1)
    assert.deepEqual(res.body.items[0].photos, [photo])
    assert.deepEqual(res.body.items[0].tags, item.tags)
    assert.ok(new Date(res.body.item.modified) > new Date(item.modified))
  })

  it('moves all but the first photo to new items', async () => {
    let photos = (await api(`/items/${item.id}`)).body.photos
    let res = await explode(item.id)

    assert.equal(res.status, 201)
    assert.deepEqual(res.body.item.photos, photos.slice(0, 1))
    modified = res.body.item.modified
    assert.deepEqual(
      res.body.items.map(it => it.photos),
      photos.slice(1).map(p => [p]))
  })

  it('refuses to explode an item with one photo', async () => {
    assert.equal((await explode(item.id)).status, 400)
    assert.equal((await explode(item.id, { photos: [1e6] })).status, 400)
  })

  it('finds every item', async () => {
    let res = await api('/items')
    assert.equal(res.body.length, item.photos.length)
  })

  it('closes the project', async () => {
    let res = await api('/close', { method: 'POST' })
    assert.equal(res.status, 200)
  })

  it('leaves one photo per item in a sound project file', () => {
    let db = new DatabaseSync(project.path, { readOnly: true })

    try {
      let rows = db.prepare(`
        SELECT count(*) AS n FROM photos GROUP BY item_id`).all()
      assert.equal(rows.length, item.photos.length)
      assert.ok(rows.every(({ n }) => n === 1))

      let row = db.prepare(
        'SELECT modified FROM subjects WHERE id = ?').get(item.id)
      assert.equal(row.modified, modified)
    } finally {
      db.close()
    }

    assert.deepEqual(checkProject(project.path), [])
  })
})
