import { env, platform } from 'node:process'
import { app } from 'electron'
import { read } from './mac-defaults.js'
import { query } from './win-shell.js'
import { warn } from '../common/log.js'

const DARWIN_PAPER = {
  'iso-a3': 'A3',
  'iso-a4': 'A4',
  'iso-a5': 'A5',
  'na-legal': 'Legal',
  'na-letter': 'Letter',
  tabloid: 'Tabloid'
}

const WIN32_PAPER = {
  1: 'Letter',
  5: 'Legal',
  8: 'A3',
  9: 'A4'
}

const PAGE_SIZES = [
  'A0',
  'A1',
  'A2',
  'A3',
  'A4',
  'A5',
  'A6',
  'Legal',
  'Letter',
  'Ledger',
  'Tabloid'
]

const LETTER_TERRITORIES = [
  'BZ',
  'CA',
  'CL',
  'CO',
  'CR',
  'GT',
  'MX',
  'NI',
  'PA',
  'PH',
  'PR',
  'SV',
  'US',
  'VE'
]

function fromEnv () {
  let name = env.PAPERSIZE?.trim().toLowerCase()
  return PAGE_SIZES.find(s => s.toLowerCase() === name)
}

function fromLocale () {
  let locale = env.LC_ALL || env.LC_PAPER || env.LANG
  let territory = locale
    ? locale.match(/_([A-Z]{2})/)?.[1]
    : app.getLocaleCountryCode()

  return LETTER_TERRITORIES.includes(territory)
    ? 'Letter'
    : 'A4'
}

export async function papersize () {
  try {
    switch (platform) {
      case 'linux':
        return fromEnv() ?? fromLocale()

      case 'darwin':
        return DARWIN_PAPER[
          await read('org.cups.PrintingPrefs', 'DefaultPaperID', 'string')
        ] ?? fromLocale()

      case 'win32':
        return WIN32_PAPER[
          await query('HKCU\\Control Panel\\International', 'iPaperSize')
        ] ?? fromLocale()
    }
  } catch (err) {
    warn({ err }, 'failed to fetch system default paper size')
  }

  return fromLocale()
}
