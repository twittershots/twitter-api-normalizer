import type {
  Tweet, TweetArticle, TweetAuthor, TweetCard, TweetMedia, VideoVariant,
} from '../types.js'

export type { Tweet } from '../types.js'

type ObjectData = Record<string, unknown>
const object = (value: unknown): ObjectData =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as ObjectData
    : {}
const array = (value: unknown): unknown[] => Array.isArray(value) ? value : []
const string = (value: unknown): string => typeof value === 'string' ? value : ''
const optionalString = (value: unknown): string | undefined => string(value) || undefined

function count(value: unknown): number | null {
  if (typeof value !== 'number' && typeof value !== 'string') return null
  if (typeof value === 'string' && !/^\d+$/.test(value)) return null
  const result = Number(value)
  return Number.isSafeInteger(result) && result >= 0 ? result : null
}

function unwrap(value: unknown): ObjectData {
  const result = object(value)
  return result.tweet ? object(result.tweet) : result
}

function author(value: unknown): TweetAuthor | null {
  const user = object(value)
  if (Object.keys(user).length === 0 ||
      (typeof user.__typename === 'string' && user.__typename !== 'User')) return null
  const core = object(user.core)
  const legacy = object(user.legacy)
  const verification = object(user.verification)
  const badge = object(object(object(user.affiliates_highlighted_label).label).badge)
  return {
    id: string(user.rest_id) || string(legacy.id_str),
    name: string(core.name) || string(legacy.name),
    username: string(core.screen_name) || string(legacy.screen_name),
    profileImageUrl: string(object(user.avatar).image_url) ||
      string(legacy.profile_image_url_https) || string(badge.url),
    profileImageShape: string(user.profile_image_shape) || 'Circle',
    isBlueVerified: (verification.is_blue_verified ?? user.is_blue_verified) === true,
    verifiedType: string(verification.verified_type) || string(legacy.verified_type),
    badgeUrl: optionalString(badge.url),
  }
}

function tweetAuthor(tweet: ObjectData): TweetAuthor | null {
  return author(object(object(tweet.core).user_results).result)
}

function mediaItem(value: unknown): TweetMedia | null {
  const entity = object(value)
  const info = object(object(object(entity.media_results).result).media_info)
  const isVideo = info.__typename === 'ApiVideo'
  const preview = isVideo ? object(info.preview_image) : info
  const url = string(entity.media_url_https) || string(preview.original_img_url)
  if (!url.trim()) return null
  const dimensions = object(entity.original_info)
  let width = count(dimensions.width ?? preview.original_img_width) ?? undefined
  let height = count(dimensions.height ?? preview.original_img_height) ?? undefined
  if (!width || !height) {
    // Use a complete size pair so dimensions from different renditions never mix.
    const sizes = object(entity.sizes)
    for (const rendition of [sizes.large, sizes.medium, sizes.small]) {
      const size = object(rendition)
      const w = count(size.w ?? size.width)
      const h = count(size.h ?? size.height)
      if (w && h) {
        width = w
        height = h
        break
      }
    }
  }
  const video = object(entity.video_info)
  const variants: VideoVariant[] = array(info.variants ?? video.variants)
    .map(object).filter(v => typeof v.url === 'string' && v.url.length > 0)
    .map(v => ({
      contentType: string(v.content_type),
      url: string(v.url),
      bitrate: count(v.bit_rate ?? v.bitrate) ?? undefined,
    }))
  const mp4 = variants.filter(v => v.contentType === 'video/mp4')
  const best = mp4.reduce<VideoVariant | undefined>((a, b) =>
    !a || (b.bitrate ?? 0) > (a.bitrate ?? 0) ? b : a, undefined)
  return {
    id: string(entity.id_str) || string(entity.media_key),
    type: string(entity.type) || (isVideo ? 'video' : info.__typename === 'ApiImage' ? 'photo' : 'unknown'),
    url,
    shortUrl: optionalString(entity.url),
    displayUrl: optionalString(entity.display_url),
    expandedUrl: optionalString(entity.expanded_url),
    width,
    height,
    altText: optionalString(entity.ext_alt_text),
    durationMillis: count(info.duration_millis ?? video.duration_millis) ?? undefined,
    videoUrl: best?.url || variants[0]?.url,
    variants,
  }
}

function article(value: unknown): TweetArticle | null {
  const result = object(object(object(value).article_results).result)
  if (!Object.keys(result).length) return null
  const cover = object(result.cover_media)
  return {
    id: string(result.id) || string(result.rest_id),
    title: string(result.title),
    previewText: string(result.preview_text),
    coverImageUrl: optionalString(cover.media_url_https) ||
      optionalString(cover.original_img_url) || optionalString(object(cover.media_info).original_img_url),
    contentState: result.content_state ? object(result.content_state) : undefined,
    mediaEntities: array(result.media_entities),
  }
}

function card(value: unknown): TweetCard | null {
  const raw = object(value)
  if (!Object.keys(raw).length) return null
  const legacy = object(raw.legacy)
  const bindings: Record<string, ObjectData> = {}
  for (const binding of array(legacy.binding_values)) {
    const item = object(binding)
    // Use own properties only, including for untrusted binding names.
    Object.defineProperty(bindings, string(item.key), {
      value: object(item.value), enumerable: true, configurable: true,
    })
  }
  const binding = (key: string): ObjectData => Object.hasOwn(bindings, key) ? bindings[key] : {}
  const result: TweetCard = { id: string(raw.rest_id), type: 'unknown', raw }
  const unified = string(binding('unified_card').string_value)
  if (unified) {
    try {
      const data = object(JSON.parse(unified))
      result.data = data
      const components = Object.values(object(data.component_objects)).map(object)
      const grok = components.find(c => c.type === 'grok_share')
      result.type = grok ? 'grok_share' : 'link'
      const destinations = object(data.destination_objects)
      const destination = object(destinations.browser_1 ?? destinations.destination_1)
      const url = object(object(destination.data).url_data)
      const details = object(object(object(data.component_objects).details_1).data)
      const image = object(Object.values(object(data.media_entities))[0])
      result.url = optionalString(url.url)
      result.domain = optionalString(url.vanity)
      result.title = optionalString(object(details.title).content)
      result.description = optionalString(object(details.subtitle).content)
      result.imageUrl = optionalString(image.media_url_https)
      return result
    } catch {
      // Malformed unified JSON still preserves the raw card for callers.
    }
  }
  const choices = Object.keys(bindings).flatMap(key => {
    const match = /^choice(\d+)_label$/.exec(key)
    return match ? [{ index: Number(match[1]), label: string(binding(key).string_value),
      count: count(binding(`choice${match[1]}_count`).string_value) }] : []
  }).sort((a, b) => a.index - b.index)
  if (choices.length) {
    result.type = 'poll'
    result.choices = choices.map(({ label, count }) => ({ label, count }))
    result.totalVotes = choices.every(c => c.count !== null)
      ? choices.reduce((sum, c) => sum + (c.count ?? 0), 0) : null
    result.endDatetimeUtc = optionalString(binding('end_datetime_utc').string_value)
    const final = binding('counts_are_final').boolean_value
    result.countsAreFinal = typeof final === 'boolean' ? final : undefined
  } else {
    result.type = 'link'
    result.url = optionalString(legacy.url)
    result.domain = optionalString(binding('domain').string_value)
    result.title = optionalString(binding('title').string_value)
    result.description = optionalString(binding('description').string_value)
    result.imageUrl = optionalString(object(binding('thumbnail_image_original').image_value).url)
  }
  return result
}

function normalize(value: unknown, fallbackId: string, ancestors: Set<object>): Tweet | null {
  const original = unwrap(value)
  if (ancestors.has(original)) return null
  const next = new Set(ancestors).add(original)
  const originalLegacy = object(original.legacy)
  const retweet = object(originalLegacy.retweeted_status_result).result
  if (retweet) {
    const normalized = normalize(retweet, '', next)
    return normalized ? {
      ...normalized, isRetweetedStatus: true,
      retweetedBy: tweetAuthor(original) ?? undefined,
    } : null
  }
  const user = tweetAuthor(original)
  if (!user || (typeof original.__typename === 'string' && original.__typename !== 'Tweet')) return null
  const legacy = originalLegacy
  const details = object(original.details)
  const counts = object(original.counts)
  const noteContainer = object(original.note_tweet)
  const note = object(object(noteContainer.note_tweet_results).result)
  const fullText = optionalString(note.text)
  const legacyEntities = object(legacy.entities)
  const media = array(original.media_entities ?? object(legacy.extended_entities).media ?? legacyEntities.media)
    .map(mediaItem).filter((m): m is TweetMedia => m !== null)
  const entities: Tweet['entities'] = Object.keys(object(note.entity_set)).length
    ? object(note.entity_set)
    : {
      ...legacyEntities,
      urls: original.url_entities ?? legacyEntities.urls,
      user_mentions: original.mention_entities ?? legacyEntities.user_mentions,
      hashtags: details.hashtag_entities ?? legacyEntities.hashtags,
      symbols: details.cashtag_entities ?? legacyEntities.symbols,
    }
  const quotedCandidates = [original.quotedPostResults, original.quoted_status_result, original.quoted_tweet_results]
  let quotedStatus: Tweet | undefined
  for (const candidate of quotedCandidates) {
    const quote = normalize(object(candidate).result, '', next)
    if (quote) { quotedStatus = quote; break }
  }
  const timestamp = details.created_at_ms
  const date = typeof timestamp === 'number' ? new Date(timestamp) : undefined
  const displayRange = details.display_text_range ?? legacy.display_text_range
  return {
    id: string(original.rest_id) || fallbackId,
    author: user,
    text: string(details.full_text) || string(legacy.full_text) || fullText || '',
    fullText,
    lang: string(legacy.lang),
    createdAt: date && Number.isFinite(date.getTime()) ? date.toISOString() : string(legacy.created_at),
    counts: {
      favorite: count(counts.favorite_count ?? legacy.favorite_count),
      reply: count(counts.reply_count ?? legacy.reply_count),
      retweet: count(counts.retweet_count ?? legacy.retweet_count),
      quote: count(counts.quote_count ?? legacy.quote_count),
      bookmark: count(counts.bookmark_count ?? legacy.bookmark_count),
      view: count(object(original.views).count),
    },
    entities,
    richtext: note.richtext || noteContainer.richtext ? object(note.richtext ?? noteContainer.richtext) : undefined,
    inlineMedia: array(object(note.media).inline_media ?? noteContainer.inline_media),
    displayTextRange: Array.isArray(displayRange) && displayRange.length === 2 &&
      displayRange.every(n => Number.isSafeInteger(n) && n >= 0) ? [...displayRange] : undefined,
    media,
    card: card(original.card ?? legacy.card),
    article: article(original.article),
    isExpandable: noteContainer.is_expandable === true,
    isQuoteStatus: legacy.is_quote_status === true || quotedCandidates.some(c => c != null),
    quotedStatus,
    isRetweetedStatus: false,
  }
}

/**
 * Normalize a complete twttr /tweet-v2 response. No fetching or presentation.
 * Returns null for unsupported envelopes, unavailable tweets or missing authors.
 * statusId is used only when the top-level tweet lacks rest_id.
 */
export function normalizeTwttrResponse(response: unknown, statusId = ''): Tweet | null {
  const result = object(object(response).result)
  const value = object(result.tweet_result_by_rest_id).result ?? object(result.tweetResult).result
  return normalize(value, statusId, new Set())
}
