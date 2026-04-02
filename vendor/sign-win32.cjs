const { createHash } = require('node:crypto')
const { promisify } = require('node:util')
const ChildProcess = require('node:child_process')
const { existsSync } = require('node:fs')
const { mkdir, writeFile } = require('node:fs/promises')
const { extname, join } = require('node:path')
const { env } = require('node:process')

const execFile = promisify(ChildProcess.execFile)

const JSIGN_VERSION = '7.6'
const JSIGN_SHA256 =
  '6cf58aa080e7ff82656f320cff8d4a3bff30408df8766806dcba3740dd839fa5'

async function setupJsign() {
  let dir = join(__dirname, 'jsign')
  let jar = join(dir, `jsign-${JSIGN_VERSION}.jar`)

  if (!existsSync(jar)) {
    console.log(`Fetching jsign ${JSIGN_VERSION} ...`)

    let res = await fetch(
      `https://github.com/ebourg/jsign/releases/download/${JSIGN_VERSION}/jsign-${JSIGN_VERSION}.jar`)

    if (!res.ok)
      throw new Error(`jsign download failed: ${res.status}`)

    let data = Buffer.from(await res.arrayBuffer())
    let sha256 = createHash('sha256').update(data).digest('hex')

    if (sha256 !== JSIGN_SHA256)
      throw new Error(`jsign checksum mismatch: ${sha256}`)

    await mkdir(dir, { recursive: true })
    await writeFile(jar, data)
  }

  return jar
}

module.exports = async function sign(filePath) {
  // To keep signature count low we sign only .exe, .node and .msix files
  let ext = extname(filePath)
  if (!(ext === '.exe' || ext === '.node' || ext === '.msix'))
    return

  let jar = await setupJsign()

  try {
    // Jsign reads the passwords from the environment,
    // so they don't show up on the command line.
    await execFile('java', [
      '-jar', jar,
      '--storetype', 'ESIGNER',
      '--storepass', 'env:WIN_SIGN_STOREPASS',
      '--alias', env.WIN_SIGN_CRED,
      '--keypass', 'env:WIN_SIGN_TOTP',
      '--tsaurl', 'http://ts.ssl.com',
      '--tsmode', 'RFC3161',
      filePath
    ], {
      env: {
        ...env,
        WIN_SIGN_STOREPASS: `${env.WIN_SIGN_USER}|${env.WIN_SIGN_PASS}`
      }
    })

  } catch (err) {
    // The error message includes the command line with the credential id,
    // so we report only the output (or the exit code) of jsign.
    throw new Error(`failed to sign ${filePath}: ${
      `${err.stdout}${err.stderr}`.trim() || err.code
    }`)
  }
}
