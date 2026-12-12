import React from 'react'

const ENTITY_TYPE_LABELS = {
  PRIVATE_KEY: 'Private key',
  AWS_SECRET_ACCESS_KEY: 'AWS secret key',
  AWS_ACCESS_KEY_ID: 'AWS access key',
  DB_URI_POSTGRES: 'Postgres URI',
  DB_URI_MONGO: 'MongoDB URI',
  DB_URI_MYSQL: 'MySQL URI',
  DB_URI_REDIS: 'Redis URI',
  DB_URI_AMQP: 'AMQP URI',
  DB_URI_MSSQL: 'MSSQL URI',
  DB_URI_COCKROACH: 'CockroachDB URI',
  PASSWORD: 'Password',
  BEARER_TOKEN: 'Bearer token',
  JWT: 'JWT token',
  ANTHROPIC_API_KEY: 'Anthropic API key',
  GCP_API_KEY: 'GCP API key',
  OPENAI_API_KEY: 'OpenAI API key',
  STRIPE_KEY: 'Stripe key',
  GITHUB_TOKEN: 'GitHub token',
  SLACK_TOKEN: 'Slack token',
  CREDIT_CARD: 'Credit card',
  SSN: 'SSN',
  AADHAAR: 'Aadhaar',
  PAN_CARD: 'PAN card',
  EMAIL: 'Email address',
  PHONE: 'Phone number',
  IPV4: 'IPv4 address',
  ACCOUNT_NUMBER: 'Account number',
  MRN: 'MRN',
  NAME: 'Name',
  DATE_OF_BIRTH: 'Date of birth',
  ADDRESS: 'Address'
}

function formatEntityLabel(entityType) {
  if (!entityType) return 'Protected entity'
  if (ENTITY_TYPE_LABELS[entityType]) return ENTITY_TYPE_LABELS[entityType]
  const raw = entityType.startsWith('CUSTOM_')
    ? entityType.slice(7)
    : entityType
  const words = raw.toLowerCase().replace(/_/g, ' ').trim()
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : 'Protected entity'
}

export default function PlaceholderChip({
  value,
  entityId,
  entityType,
  variant = 'tag'
}) {
  const label = formatEntityLabel(entityType)
  const resolvedId = entityId ?? value
  const resolvedType = entityType || 'ENTITY'

  if (variant === 'restored') {
    return (
      <mark
        data-entity-id={resolvedId}
        data-type={resolvedType}
        title={`${label} · restored locally`}
        className="inline bg-[var(--green-bg)] text-[var(--green)] px-[2px] py-0 rounded-[3px] border-0 outline-none font-mono leading-[inherit]"
        style={{ boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone' }}
      >
        {value}
      </mark>
    )
  }

  const tooltip =
    variant === 'decoy'
      ? `${label} · fake value in use`
      : `${label} · masked placeholder`

  return (
    <mark
      data-entity-id={resolvedId}
      data-type={resolvedType}
      title={tooltip}
      className="inline bg-[var(--amber-bg)] text-[var(--amber)] px-[2px] py-0 rounded-[3px] border-0 outline-none font-mono leading-[inherit]"
      style={{ boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone' }}
    >
      {value}
    </mark>
  )
}
