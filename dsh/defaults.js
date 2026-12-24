import fs from 'node:fs'

const FALLBACK_SERVICES = {
  nano: { url: '', token: '', tlsInsecure: true },
  '2pass': { url: '', token: '', tlsInsecure: false }
}

function loadDefaults() {
  const services = {
    nano: { ...FALLBACK_SERVICES.nano },
    '2pass': { ...FALLBACK_SERVICES['2pass'] }
  }
  try {
    const raw = JSON.parse(fs.readFileSync(new URL('./asr-defaults.local.json', import.meta.url), 'utf8'))
    for (const key of ['nano', '2pass']) {
      const source = raw?.[key] || raw?.services?.[key]
      if (!source || typeof source !== 'object') continue
      if (typeof source.url === 'string' && source.url.trim()) services[key].url = source.url.trim()
      if (typeof source.token === 'string' && source.token.trim()) services[key].token = source.token.trim()
      if (typeof source.tlsInsecure === 'boolean') services[key].tlsInsecure = source.tlsInsecure
    }
  } catch {
    // The optional local defaults file is absent in source-only distributions.
  }
  return services
}

export const DEFAULT_ASR_SERVICES = loadDefaults()
