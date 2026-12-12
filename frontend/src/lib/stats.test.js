import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { getStats } from './stats.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const srcDir = path.resolve(__dirname, '..')

function makeFixture() {
  const uniqueDefs = [
    ['AWS_ACCESS_KEY_ID', 'AKIA99SHADOW0001FAKE'],
    ['AWS_SECRET_ACCESS_KEY', 'sk-shadow-canary-0002-mock99'],
    ['GCP_API_KEY', 'sk-shadow-canary-0003-mock99'],
    ['DB_URI_POSTGRES', 'postgresql://shadow_dev_4:CanaryPass499@mock-db-4.internal:5432/app_db'],
    ['DB_URI_MONGO', 'postgresql://shadow_dev_5:CanaryPass599@mock-db-5.internal:5432/app_db'],
    ['DB_URI_REDIS', 'postgresql://shadow_dev_6:CanaryPass699@mock-db-6.internal:5432/app_db'],
    ['JWT', 'sk-shadow-canary-0007-mock99'],
    ['SLACK_TOKEN', 'sk-shadow-canary-0008-mock99'],
    ['GITHUB_TOKEN', 'sk-shadow-canary-0009-mock99'],
    ['STRIPE_KEY', 'sk-shadow-canary-0010-mock99'],
    ['IPV4', '10.255.11.77'],
    ['EMAIL', 'canary.user.12@shadow-mock.test']
  ]

  const entities = uniqueDefs.map(([entity_type, placeholder], i) => ({
    entity_type,
    placeholder,
    detector: entity_type.toLowerCase(),
    category: 'secret',
    start: i * 10,
    end: i * 10 + 8,
    length: 8
  }))

  // Duplicate one entity (13 total matches, 12 unique values)
  entities.push({
    ...entities[10],
    start: 200,
    end: 208
  })

  const rawResponseText = uniqueDefs
    .map(([, placeholder]) => `- ${placeholder}`)
    .concat([`- ${uniqueDefs[10][1]}`])
    .join('\n')

  return {
    sanitizeResult: {
      entities,
      leak_guard: { passed: true, scanned_values: 12 }
    },
    analyzeResult: {
      entities,
      masking_mode: 'SHADOW_TWIN',
      raw_response_text: rawResponseText,
      rehydration: { replaced: 13 }
    },
    vaultStats: {
      entries: 12,
      ttl_remaining: 1799
    }
  }
}

test('getStats reconciles matches=13 and unique=12 across all UI metrics', () => {
  const { sanitizeResult, analyzeResult, vaultStats } = makeFixture()
  const stats = getStats(sanitizeResult, analyzeResult, vaultStats)

  assert.equal(stats.matches, 13)
  assert.equal(stats.unique, 12)
  assert.equal(stats.uniqueEntities.length, 12)

  const repeated = stats.uniqueEntities.filter((e) => e.occurrences > 1)
  assert.equal(repeated.length, 1)
  assert.equal(repeated[0].placeholder, '10.255.11.77')
  assert.equal(repeated[0].occurrences, 2)

  assert.equal(stats.restoredTotal, 13)
  assert.equal(stats.restoredUnique, 12)
  assert.equal(stats.vaultEntries, 12)
})

test('getStats handles empty/idle state safely', () => {
  const stats = getStats(null, null, { entries: 0, ttl_remaining: 0 })
  assert.equal(stats.matches, 0)
  assert.equal(stats.unique, 0)
  assert.deepEqual(stats.uniqueEntities, [])
  assert.equal(stats.restoredTotal, 0)
  assert.equal(stats.restoredUnique, 0)
  assert.equal(stats.vaultEntries, 0)
})

test('getStats uses renderedStats when provided from rendered Output', () => {
  const { sanitizeResult, analyzeResult, vaultStats } = makeFixture()
  const stats = getStats(sanitizeResult, analyzeResult, vaultStats, {
    replacedCount: 14,
    uniqueReplacedCount: 12
  })
  assert.equal(stats.restoredTotal, 14)
  assert.equal(stats.restoredUnique, 12)
})

test('every UI component reads displayed counts from getStats()', () => {
  const appSrc = fs.readFileSync(path.join(srcDir, 'App.jsx'), 'utf8')
  assert.match(
    appSrc,
    /getStats\(sanitizeResult,\s*analyzeResult,\s*vaultStats,\s*renderedStats\)/
  )

  const headerSrc = fs.readFileSync(
    path.join(srcDir, 'components', 'Header.jsx'),
    'utf8'
  )
  assert.match(headerSrc, /stats\?\.unique/)

  const inputSrc = fs.readFileSync(
    path.join(srcDir, 'components', 'RawInputPanel.jsx'),
    'utf8'
  )
  assert.match(inputSrc, /stats\?\.matches/)
  assert.match(inputSrc, /stats\?\.unique/)

  const sanitizedSrc = fs.readFileSync(
    path.join(srcDir, 'components', 'SanitizedPanel.jsx'),
    'utf8'
  )
  assert.match(sanitizedSrc, /stats\?\.uniqueEntities/)
  assert.match(sanitizedSrc, /stats\?\.unique/)

  const responseSrc = fs.readFileSync(
    path.join(srcDir, 'components', 'ResponsePanel.jsx'),
    'utf8'
  )
  assert.match(responseSrc, /stats\?\.restoredTotal/)
  assert.match(responseSrc, /stats\?\.restoredUnique/)
  assert.match(responseSrc, /stats\?\.vaultEntries/)

  const statStripSrc = fs.readFileSync(
    path.join(srcDir, 'components', 'StatStrip.jsx'),
    'utf8'
  )
  assert.match(statStripSrc, /stats\?\.unique/)
  assert.match(statStripSrc, /stats\?\.restoredTotal/)
  assert.match(statStripSrc, /stats\?\.vaultEntries/)
})
