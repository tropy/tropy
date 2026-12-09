const { createHash } = require('node:crypto')
const { promisify } = require('node:util')
const ChildProcess = require('node:child_process')
const { existsSync } = require('node:fs')
const { mkdir, open, writeFile } = require('node:fs/promises')
const { extname, join } = require('node:path')
const { env } = require('node:process')

const execFile = promisify(ChildProcess.execFile)

const JSIGN_VERSION = '7.6'
const JSIGN_SHA256 =
  '6cf58aa080e7ff82656f320cff8d4a3bff30408df8766806dcba3740dd839fa5'

// Azure Artifact Signing (none of these are secret)
const AZURE_TENANT_ID = '559999ff-bab1-4dc7-ba89-65abdb9d5637'
const AZURE_CLIENT_ID = '599c2262-c857-403d-8e8d-544fdbb81e56'
const AZURE_ENDPOINT = 'eus.codesigning.azure.net'
const AZURE_PROFILE = 'tropy/tropy'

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

let azureToken

// Exchanges the job's GitHub OIDC token for an Entra access token.
// Needs `id-token: write` in the workflow.
// The token is cached for all files signed by this process.
async function getAzureToken() {
  if (azureToken?.expires > Date.now() + 300_000)
    return azureToken.value

  let { ACTIONS_ID_TOKEN_REQUEST_URL, ACTIONS_ID_TOKEN_REQUEST_TOKEN } = env

  if (!ACTIONS_ID_TOKEN_REQUEST_URL || !ACTIONS_ID_TOKEN_REQUEST_TOKEN)
    throw new Error('missing GitHub OIDC token (id-token: write)')

  let url = new URL(ACTIONS_ID_TOKEN_REQUEST_URL)
  url.searchParams.set('audience', 'api://AzureADTokenExchange')

  let res = await fetch(url, {
    headers: { Authorization: `Bearer ${ACTIONS_ID_TOKEN_REQUEST_TOKEN}` }
  })

  if (!res.ok)
    throw new Error(`GitHub OIDC token request failed: ${res.status}`)

  let { value } = await res.json()

  res = await fetch(
    `https://login.microsoftonline.com/${AZURE_TENANT_ID}/oauth2/v2.0/token`, {
      method: 'POST',
      body: new URLSearchParams({
        client_id: AZURE_CLIENT_ID,
        grant_type: 'client_credentials',
        scope: 'https://codesigning.azure.net/.default',
        client_assertion_type:
          'urn:ietf:params:oauth:client-assertion-type:jwt-bearer',
        client_assertion: value
      })
    })

  let data = await res.json()

  // The error description includes the received subject (AADSTS700213),
  // but no tokens.
  if (!res.ok)
    throw new Error(`Azure token request failed: ${
      data.error_description || res.status
    }`)

  azureToken = {
    value: data.access_token,
    expires: Date.now() + data.expires_in * 1000
  }

  return azureToken.value
}

// Authenticode signatures are stored in the PE certificate table
// (data directory 4), so a non-empty entry means the file is signed.
async function isSigned(filePath) {
  let file = await open(filePath)

  try {
    let { buffer, bytesRead } =
      await file.read(Buffer.alloc(4096), 0, 4096, 0)

    if (bytesRead < 64)
      return false

    let pe = buffer.readUInt32LE(0x3c)

    if (pe + 176 > bytesRead || buffer.readUInt32LE(pe) !== 0x4550)
      return false

    let optionalHeader = pe + 24
    let dataDirectory = optionalHeader +
      (buffer.readUInt16LE(optionalHeader) === 0x20b ? 112 : 96)

    return buffer.readUInt32LE(dataDirectory + 4 * 8 + 4) > 0

  } finally {
    await file.close()
  }
}

module.exports = async function sign(filePath) {
  let backend = env.WIN_SIGN_BACKEND

  // To keep signature count low we sign only .exe and .node files,
  // and .dll files with Azure, which includes enough signatures.
  let ext = extname(filePath)
  if (!(ext === '.exe' || ext === '.node' ||
    (ext === '.dll' && backend === 'azure')))
    return

  // Signing a signed file adds another signature,
  // e.g. to Microsoft's DLLs or our pre-signed libvips DLLs.
  if (await isSigned(filePath)) {
    console.log(`skipping ${filePath}: already signed`)
    return
  }

  let jar = await setupJsign()
  let args
  let storepass

  switch (backend) {
    case 'azure':
      args = [
        '--storetype', 'TRUSTEDSIGNING',
        '--keystore', AZURE_ENDPOINT,
        '--storepass', 'env:WIN_SIGN_STOREPASS',
        '--alias', AZURE_PROFILE,
        '--tsaurl', 'http://timestamp.acs.microsoft.com',
        '--tsmode', 'RFC3161'
      ]
      storepass = await getAzureToken()
      break

    case 'sslcom':
      args = [
        '--storetype', 'ESIGNER',
        '--storepass', 'env:WIN_SIGN_STOREPASS',
        '--alias', env.WIN_SIGN_CRED,
        '--keypass', 'env:WIN_SIGN_TOTP',
        '--tsaurl', 'http://ts.ssl.com',
        '--tsmode', 'RFC3161'
      ]
      storepass = `${env.WIN_SIGN_USER}|${env.WIN_SIGN_PASS}`
      break

    default:
      throw new Error(`unknown signing backend: ${backend}`)
  }

  try {
    // Jsign reads the passwords and tokens from the environment,
    // so they don't show up on the command line.
    await execFile('java', ['-jar', jar, ...args, filePath], {
      env: {
        ...env,
        WIN_SIGN_STOREPASS: storepass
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
