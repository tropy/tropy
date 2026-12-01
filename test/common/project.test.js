import assert from 'node:assert/strict'
import { stat, mkdir, rm, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { isAbsolute, join } from 'node:path'
import { mkprojtmp } from '../support/project.js'
import { mkdtmp, mktmp } from '../support/tmp.js'
import { convert, create, load, open, pstat, save } from '#tropy/common/project.js'
import { delay } from '#tropy/common/util.js'

describe('common/project', () => {

  describe('create', () => {
    let tmp = mkdtmp()

    describe('*.tpy', () => {
      let tpy = mkprojtmp('test.tpy', { id: 'abc123', name: 'Daedalus' })

      it('creates a project file', async () => {
        let { db, path } = tpy.current

        expect((await stat(path)).isFile()).to.be.true

        let project = await db.get('select * from project')

        expect(project).to.have.property('name', 'Daedalus')
        expect(project).to.have.property('base', null)
        expect(project).to.have.property('store', null)
        expect(project).to.have.property('project_id', 'abc123')

        expect(await db.version()).to.be.a('number').above(1601010000)
      })
    })

    describe('managed', () => {
      let tpm = mkprojtmp('test.tropy', { name: 'Ariadne' })

      it('creates managed project folders and database', async () => {
        let { db, path } = tpm.current

        expect((await stat(path)).isDirectory()).to.be.true
        expect((await stat(join(path, 'project.tpy'))).isFile()).to.be.true
        expect((await stat(join(path, 'assets'))).isDirectory()).to.be.true

        let project = await db.get('select * from project')

        expect(project).to.have.property('name', 'Ariadne')
        expect(project).to.have.property('base', 'project')
        expect(project).to.have.property('store', 'assets')

        expect(project)
          .to.have.property('project_id')
          .and.match(/^[0-9a-f-]+$/)

        expect(await db.version()).to.be.a('number').above(2207140000)
      })
    })

    it('rejects unknown file extensions', async () => {
      await assert.rejects(
        () => create('tropy.db', F.schema(), F.appDir),
        { message: /unknown project file extension/ })
    })

    it('rejects if file or directory already exists', async () => {
      let tpy = join(tmp, 'file.tpy')
      let tpm = join(tmp, 'file.tropy')

      await writeFile(tpy, '')
      await mkdir(tpm)

      await assert.rejects(
        () => create(tpy, F.schema(), F.appDir),
        { message: /project file exists/ })

      await assert.rejects(
        () => create(tpm, F.schema(), F.appDir),
        { message: /project file exists/ })
    })
  })

  describe('load', () => {
    describe('*.tpy', () => {
      let tpy = mkprojtmp('test.tpy', { name: 'Daedalus' })

      it('returns project info', async () => {
        let { db } = tpy.current
        let project = await load(db)

        expect(project.name).to.equal('Daedalus')
        expect(project.base).to.be.null
        expect(project.store).to.be.null
        expect(project.isManaged).to.be.false
      })

      it('is blank without subjects', async () => {
        let { db } = tpy.current
        expect((await load(db)).isBlank).to.be.true

        await db.run('INSERT INTO subjects DEFAULT VALUES')
        expect((await load(db)).isBlank).to.be.false
      })
    })

    describe('managed', () => {
      let tpm = mkprojtmp('test.tropy', { name: 'Ariadne' })

      it('returns project info', async () => {
        let { db } = tpm.current
        let project = await load(db)

        expect(project.name).to.equal('Ariadne')
        expect(project.base).to.equal('project')
        expect(project.isManaged).to.be.true
        expect(isAbsolute(project.store)).to.be.true
      })
    })
  })

  describe('pstat', () => {
    describe('*.tpy', () => {
      let tpy = mkprojtmp('test.tpy', { name: 'Daedalus' })

      it('returns project stats', async () => {
        let stats = await pstat(tpy.current.path)

        expect(stats).to.have.property('name', 'Daedalus')
        expect(stats).to.have.property('path', tpy.current.path)
        expect(stats).to.have.property('items', 0)
        expect(stats).to.have.property('photos', 0)
        expect(stats).to.have.property('notes', 0)
      })

      it('does not count trashed or deleted contents', async () => {
        let { db, path } = tpy.current

        await db.exec(`
          INSERT INTO subjects (id) VALUES (1), (2), (11), (12), (21);
          INSERT INTO images (id) VALUES (11), (12), (21);
          INSERT INTO items (id) VALUES (1), (2);
          INSERT INTO photos (id, item_id, path, mimetype, checksum)
            VALUES (11, 1, 'a', 'image/jpeg', 'a'),
              (12, 1, 'b', 'image/jpeg', 'b'),
              (21, 2, 'c', 'image/jpeg', 'c');
          INSERT INTO notes (id, text, state, deleted)
            VALUES (11, 'a', '{}', NULL), (11, 'b', '{}', datetime('now')),
              (12, 'c', '{}', NULL), (21, 'd', '{}', NULL);
          INSERT INTO trash (id) VALUES (2), (12);`)

        expect(await pstat(path))
          .to.include({ items: 1, photos: 1, notes: 1 })
      })

      it('returns null if file not modified since', async () => {
        await delay(100)
        expect(await pstat(tpy.current.path, Date.now())).to.be.null
      })
    })

    describe('managed', () => {
      let tpm = mkprojtmp('test.tropy', { name: 'Ariadne' })

      it('returns project stats', async () => {
        let stats = await pstat(tpm.current.path)

        expect(stats).to.have.property('name', 'Ariadne')
        expect(stats).to.have.property('path', tpm.current.path)
        expect(stats).to.have.property('items', 0)
        expect(stats).to.have.property('photos', 0)
        expect(stats).to.have.property('notes', 0)
      })

      it('returns null if file not modified since', async () => {
        await delay(100)
        expect(await pstat(tpm.current.path, Date.now())).to.be.null
      })

      it('returns folder path when given database file', async () => {
        let stats = await pstat(join(tpm.current.path, 'project.tpy'))
        expect(stats).to.have.property('path', tpm.current.path)
      })
    })

    it('rejects files with unknown extensions', async () => {
      await assert.rejects(
        () => pstat('test.txt'),
        { message: /unknown project file extension/ })
    })

    it('rejects missing files', async () => {
      await assert.rejects(
        () => pstat('test.tpy'),
        { code: 'ENOENT' })
    })
  })

  describe('save', () => {
    let tpy = mkprojtmp('test.tpy', { id: 'abc123', name: 'Daedalus' })

    it('saves project properties', async () => {
      let { db } = tpy.current
      await save(db, { id: 'abc123', name: 'Icarus' })
      expect((await load(db)).name).to.equal('Icarus')
    })

    it('rejects unknown properties', async () => {
      let { db } = tpy.current
      await assert.rejects(
        () => save(db, { id: 'abc123', project_id: 'x' }),
        { message: /cannot save project_id/ })
    })
  })

  describe('open', () => {
    let tpy = mkprojtmp('test.tpy', { name: 'Daedalus' })
    let migrate = join(F.appDir, 'db', 'migrate', 'project')

    it('flags projects newer than the latest migration', async () => {
      let { db, path } = tpy.current
      let version = await db.version()
      await db.version(version + 1)
      await db.close()

      let [other, project] = await open(path, { migrate })

      expect(project.warnings).to.include('newer')
      expect(await other.version()).to.equal(version + 1)

      await other.close()
    })

    it('records access from the first write until close', async () => {
      let { db, path } = tpy.current
      await db.close()

      let [other] = await open(path, { migrate, user: 'u1' })
      expect(await other.all('SELECT * FROM access')).to.be.empty

      // Closes right after the first write.
      await other.run(`
        INSERT INTO access (uuid, version, path)
          WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 120)
          SELECT 'old', '1.0', 'p' FROM n`)
      await other.close()

      let [check] = await open(path)
      let rows = await check.all('SELECT uuid, closed FROM access ORDER BY rowid')
      await check.close()

      expect(rows).to.have.length(100)
      expect(rows.at(-1).uuid).to.equal('u1')
      expect(rows.at(-1).closed).to.be.a('string')
    })

    describe('Tropy 1.16 projects', () => {
      let path = mktmp('old.tpy')

      it('have no compatibility number before migration', async () => {
        await create(path, F.join('db', 'project-1.16.0.sql'), F.appDir)

        let [db] = await open(path)
        expect(await db.compatibility()).to.equal(0)

        await db.close()
      })

      it('are migrated to the latest version', async () => {
        let [db, project] = await open(path, { migrate })

        expect(project.warnings).to.be.empty
        expect(await db.version())
          .to.equal(await tpy.current.db.version())
        expect(await db.compatibility()).to.equal(0)

        await db.close()
      })
    })

    describe('managed projects', () => {
      let tpm = mkprojtmp('test.tropy', { name: 'Ariadne' })

      it('open as the folder also by their database file', async () => {
        let { db, path } = tpm.current
        await db.close()

        let [other, project] = await open(join(path, 'project.tpy'), { migrate })

        expect(other.journalMode).to.equal('wal')
        expect(project).to.include({ path, isManaged: true })

        await other.close()
      })

      it('flags a missing store', async () => {
        let { db, path } = tpm.current
        await db.close()
        await rm(join(path, 'assets'), { recursive: true })

        let [other, project] = await open(path, { migrate })

        expect(project.warnings).to.include('store')

        await other.close()
      })
    })

    it('refuses projects with a higher compatibility number', async () => {
      let { db, path } = tpy.current
      await db.version(await db.version() + 1, 99)
      await db.close()

      await assert.rejects(() => open(path, { migrate }), { code: 'ENEWER' })
    })
  })

  describe('convert', () => {
    let tpy = mkprojtmp('a.tpy', { name: 'Daedalus' })
    let tpm = mktmp('b.tropy')

    it('converts *.tpy to *.tropy', async () => {
      await convert(tpy.current.path, tpm, F.appDir)
      let [db, project] = await open(tpm)

      expect(project.name).to.equal('Daedalus')
      expect(project.base).to.equal('project')
      expect(project.isManaged).to.be.true
      expect(isAbsolute(project.store)).to.be.true

      expect(existsSync(join(tpm, 'project.tpy-wal'))).to.be.ok
      expect(existsSync(join(tpm, '.DirIcon'))).to.be.ok
      expect(existsSync(join(tpm, 'folder.ico'))).to.be.ok
      expect(existsSync(join(tpm, 'desktop.ini'))).to.be.ok

      await db.close()
    })

    it('throws when trying to convert to *.tpy', async () => {
      await assert.rejects(
        () => convert('a.tropy', 'b.tpy'),
        { message: /not implemented/ })
    })

    it('throws when trying to convert to same type', async () => {
      await assert.rejects(
        () => convert('a.tpy', 'b.tpy'),
        { message: /different types/ })
    })

    it('throws when given no source', async () => {
      await assert.rejects(() => convert())
    })

    it('throws when given no target', async () => {
      await assert.rejects(() => convert('test.tpy'))
    })

    it('throws when given target only', async () => {
      await assert.rejects(() => convert(null, 'test.tropy'))
    })

    it('throws when given bad source path', async () => {
      await assert.rejects(() => convert('a.txt'))
    })

    it('throws when given bad target path', async () => {
      await assert.rejects(
        () => convert('a.tpy', 'b.txt'),
        { message: /file extension/ })
    })
  })
})
