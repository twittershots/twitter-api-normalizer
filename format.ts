/** Optional formatting helpers. Import from twitter-api-normalizer/format. */
export function formatCount(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return ''
  const magnitude = Math.abs(value)
  if (magnitude < 1_000) return String(value)
  const divisor = magnitude < 1_000_000 ? 1_000 : 1_000_000
  const suffix = divisor === 1_000 ? 'K' : 'M'
  return `${(value / divisor).toFixed(value % divisor === 0 ? 0 : 1)}${suffix}`
}

export function formatProfileImageUrl(url: string): string {
  // Change only Twitter avatar paths; preserve the query and other assets.
  return url.replace(/^(https?:\/\/pbs\.twimg\.com\/profile_images\/[^?#]+)_normal(\.[^/?#]+)(?=[?#]|$)/, '$1_x96$2')
}

/** Escapes plain text for an HTML body and converts line breaks to <br>. */
export function formatTextHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;').replace(/\r\n?|\n/g, '<br>')
}
