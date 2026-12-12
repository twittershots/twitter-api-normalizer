import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { normalizeTwttrResponse } from 'twitter-api-normalizer/twttr'
import { formatCount, formatProfileImageUrl, formatTextHtml } from 'twitter-api-normalizer/format'

const loadData = name => JSON.parse(readFileSync(new URL(`./data/${name}.json`, import.meta.url), 'utf8'))
const user = { rest_id: 'u1', legacy: { name: 'Example', screen_name: 'example',
  profile_image_url_https: 'https://pbs.twimg.com/profile_images/1/avatar_normal.jpg' } }
const base = () => ({
  __typename: 'Tweet', rest_id: '123', core: { user_results: { result: structuredClone(user) } },
  legacy: { full_text: ' Hello &amp; welcome\n', favorite_count: 14900, reply_count: 0,
    retweet_count: 7, created_at: 'Fri Dec 11 00:00:00 +0000 2026', entities: {} },
  views: { count: '1234' },
})
const envelope = (tweet, key = 'tweet_result_by_rest_id') => ({ result: { [key]: { result: tweet } } })

test('captured split-schema quoted video, full text, verification and input preservation', () => {
  const response = loadData('rapid-v2-quoted-video')
  const before = structuredClone(response)
  const raw = response.result.tweet_result_by_rest_id.result
  const tweet = normalizeTwttrResponse(response)
  assert.equal(tweet.id, '2131468497335316838')
  assert.equal(tweet.text, raw.details.full_text)
  assert.equal(tweet.author.username, 'theo')
  assert.equal(tweet.author.isBlueVerified, true)
  assert.equal(tweet.author.profileImageUrl, raw.core.user_results.result.avatar.image_url)
  assert.equal(tweet.counts.favorite, 14900)
  assert.equal(Date.parse(tweet.createdAt), raw.details.created_at_ms)
  const quote = tweet.quotedStatus
  const rawQuote = raw.quotedPostResults.result
  assert.equal(quote.id, '2131466959531442389')
  assert.equal(quote.author.verifiedType, 'Business')
  assert.equal(quote.author.isBlueVerified, true)
  assert.equal(quote.text, rawQuote.details.full_text)
  assert.equal(quote.fullText, rawQuote.note_tweet.note_tweet_results.result.text)
  assert.deepEqual(quote.richtext, rawQuote.note_tweet.note_tweet_results.result.richtext)
  assert.deepEqual(quote.inlineMedia, [])
  const video = quote.media[0]
  assert.equal(video.type, 'video')
  assert.equal(video.url, 'https://pbs.twimg.com/media/HZSqUCta8AA8gsE.jpg')
  assert.equal(video.width, 1920)
  assert.equal(video.height, 1080)
  assert.equal(video.durationMillis, 129429)
  assert.equal(video.videoUrl, 'https://video.twimg.com/amplify_video/2131461993253273600/vid/avc1/1920x1080/1-DO9Bta6hp_8Dem.mp4')
  assert.deepEqual(response, before)
  assert.equal('formattedText' in tweet, false)
})

test('captured standalone video and original media addresses', () => {
  const tweet = normalizeTwttrResponse(loadData('rapid-v2-video'))
  assert.equal(tweet.id, '2131328065410404730')
  assert.equal(tweet.media[0].type, 'video')
  assert.equal(tweet.media[0].durationMillis, 6916)
  assert.match(tweet.media[0].videoUrl, /\.mp4/)
})

test('standalone expandable video with result IDs, perspectives and edit metadata', () => {
  // Collapsed fields in the supplied response reuse the same tweet's existing quoted test data.
  const response = loadData('rapid-v2-expandable-video')
  const before = structuredClone(response)
  const raw = response.result.tweet_result_by_rest_id.result
  const tweet = normalizeTwttrResponse(response)
  assert.ok(tweet)
  assert.equal(tweet.id, '2131466959531442389')
  assert.equal(tweet.author.username, 'OpenAI')
  assert.equal(tweet.author.verifiedType, 'Business')
  assert.equal(tweet.author.isBlueVerified, true)
  assert.equal(tweet.text, raw.details.full_text)
  assert.equal(tweet.fullText, raw.note_tweet.note_tweet_results.result.text)
  assert.notEqual(tweet.text, tweet.fullText)
  assert.equal(tweet.isExpandable, true)
  assert.equal(tweet.lang, 'en')
  assert.equal(tweet.createdAt, '2026-12-11T19:11:38.000Z')
  assert.deepEqual(tweet.counts, {
    favorite: 79797, reply: 3073, retweet: 7842,
    quote: 6459, bookmark: 19147, view: 14358676,
  })
  assert.deepEqual(tweet.entities, raw.note_tweet.note_tweet_results.result.entity_set)
  assert.deepEqual(tweet.richtext, raw.note_tweet.note_tweet_results.result.richtext)
  assert.deepEqual(tweet.inlineMedia, [])
  assert.deepEqual(tweet.displayTextRange, [0, 280])
  assert.equal(tweet.media.length, 1)
  assert.equal(tweet.media[0].type, 'video')
  assert.equal(tweet.media[0].durationMillis, 129429)
  assert.equal(tweet.media[0].videoUrl, 'https://video.twimg.com/amplify_video/2131461993253273600/vid/avc1/1920x1080/1-DO9Bta6hp_8Dem.mp4')
  assert.equal(tweet.isQuoteStatus, false)
  assert.equal(tweet.quotedStatus, undefined)
  assert.equal(tweet.isRetweetedStatus, false)
  assert.deepEqual(response, before)
})

test('legacy and camelCase envelopes, visibility wrappers, numeric counts and raw text', () => {
  for (const key of ['tweet_result_by_rest_id', 'tweetResult']) {
    for (const wrapped of [false, true]) {
      const source = base()
      const tweet = normalizeTwttrResponse(envelope(wrapped ? { tweet: source } : source, key))
      assert.equal(tweet.text, source.legacy.full_text)
      assert.equal(tweet.createdAt, source.legacy.created_at)
      assert.deepEqual(tweet.counts, { favorite: 14900, reply: 0, retweet: 7, view: 1234, quote: null, bookmark: null })
    }
  }
})

test('split fields take precedence, preserve entities, long text and valid timestamps', () => {
  const source = base()
  source.details = { full_text: 'Short', created_at_ms: 1796990352000, display_text_range: [0, 5], hashtag_entities: [] }
  source.counts = { favorite_count: 0 }
  source.note_tweet = { is_expandable: true, note_tweet_results: { result: { text: 'Long &amp; text', entity_set: { urls: [] }, richtext: { richtext_tags: [] } } } }
  let tweet = normalizeTwttrResponse(envelope(source))
  assert.equal(tweet.text, 'Short')
  assert.equal(tweet.fullText, 'Long &amp; text')
  assert.deepEqual(tweet.entities, { urls: [] })
  assert.equal(tweet.counts.favorite, 0)
  assert.equal(tweet.createdAt, '2026-12-11T11:59:12.000Z')
  delete source.details.full_text
  delete source.legacy.full_text
  assert.equal(normalizeTwttrResponse(envelope(source)).text, 'Long &amp; text')
  source.details.created_at_ms = 1e100
  assert.equal(normalizeTwttrResponse(envelope(source)).createdAt, source.legacy.created_at)
})

test('quote aliases, placeholders, nested quotes, cycles and wrapped retweets', () => {
  for (const key of ['quotedPostResults', 'quoted_status_result', 'quoted_tweet_results']) {
    const source = base()
    source[key] = { result: { tweet: base() } }
    assert.equal(normalizeTwttrResponse(envelope(source)).quotedStatus.id, '123')
    source[key] = { result: { rest_id: 'placeholder' } }
    assert.equal(normalizeTwttrResponse(envelope(source)).quotedStatus, undefined)
    assert.equal(normalizeTwttrResponse(envelope(source)).isQuoteStatus, true)
    source[key] = { result: source }
    assert.equal(normalizeTwttrResponse(envelope(source)).quotedStatus, undefined)
  }
  const source = base()
  source.quotedPostResults = { result: { rest_id: 'only-id' } }
  source.quoted_tweet_results = { result: base() }
  assert.ok(normalizeTwttrResponse(envelope(source)).quotedStatus)
  const retweet = base()
  retweet.rest_id = 'retweet'
  retweet.legacy.retweeted_status_result = { result: { tweet: source } }
  const tweet = normalizeTwttrResponse(envelope(retweet))
  assert.equal(tweet.id, '123')
  assert.equal(tweet.retweetedBy.username, 'example')
  assert.equal(tweet.isRetweetedStatus, true)
  assert.ok(tweet.quotedStatus)
})

test('legacy photos, GIF/video variants, highest MP4 bitrate and HLS fallback without mutation', () => {
  const source = base()
  const variants = [{ content_type: 'application/x-mpegURL', url: 'https://video/stream.m3u8' },
    { content_type: 'video/mp4', bitrate: 10, url: 'https://video/low.mp4' },
    { content_type: 'video/mp4', bitrate: 100, url: 'https://video/high.mp4' }]
  source.legacy.extended_entities = { media: [
    { type: 'photo', media_url_https: 'https://image/photo?name=orig', original_info: { width: 12, height: 34 }, ext_alt_text: 'alt' },
    { type: 'animated_gif', media_url_https: 'https://image/gif', video_info: { variants } },
    { type: 'video', media_url_https: 'https://image/video', video_info: { variants: variants.slice(0, 1) } },
    { type: 'photo' }, null,
  ] }
  const before = structuredClone(source)
  const tweet = normalizeTwttrResponse(envelope(source))
  assert.equal(tweet.media.length, 3)
  assert.equal(tweet.media[0].url, 'https://image/photo?name=orig')
  assert.equal(tweet.media[0].altText, 'alt')
  assert.equal(tweet.media[1].videoUrl, 'https://video/high.mp4')
  assert.equal(tweet.media[2].videoUrl, 'https://video/stream.m3u8')
  assert.deepEqual(source, before)
})

test('poll votes, link/unified/Grok cards and articles preserve data without display transformations', () => {
  const source = base()
  const binding = (key, value) => ({ key, value: { string_value: value } })
  source.card = { rest_id: 'poll', legacy: { binding_values: [
    binding('choice2_label', 'B'), binding('choice2_count', '3'),
    binding('choice1_label', 'A'), binding('choice1_count', '2'),
  ] } }
  let tweet = normalizeTwttrResponse(envelope(source))
  assert.equal(tweet.card.totalVotes, 5)
  assert.deepEqual(tweet.card.choices, [{ label: 'A', count: 2 }, { label: 'B', count: 3 }])
  source.card = { legacy: { binding_values: [binding('domain', 'www.example.com'),
    { key: 'thumbnail_image_original', value: { image_value: { url: 'https://image/card?name=orig' } } }] } }
  tweet = normalizeTwttrResponse(envelope(source))
  assert.equal(tweet.card.domain, 'www.example.com')
  assert.equal(tweet.card.imageUrl, 'https://image/card?name=orig')
  const data = { component_objects: { details_1: { data: { title: { content: 'Title' } } } },
    media_entities: { photo: { media_url_https: 'https://image/unified?name=orig' } } }
  source.card = { legacy: { binding_values: [binding('unified_card', JSON.stringify(data))] } }
  assert.equal(normalizeTwttrResponse(envelope(source)).card.imageUrl, 'https://image/unified?name=orig')
  data.component_objects.grok = { type: 'grok_share', data: { conversation_preview: ['hello'] } }
  source.card.legacy.binding_values = [binding('unified_card', JSON.stringify(data))]
  assert.equal(normalizeTwttrResponse(envelope(source)).card.type, 'grok_share')
  source.card.legacy.binding_values = [binding('unified_card', '{invalid')]
  assert.ok(normalizeTwttrResponse(envelope(source)).card.raw)
  source.article = { article_results: { result: { id: 'article', title: 'Title',
    cover_media: { media_info: { original_img_url: 'https://image/article?name=orig' } },
    content_state: { blocks: [{ text: 'body' }], entityMap: [] } } } }
  const article = normalizeTwttrResponse(envelope(source)).article
  assert.equal(article.coverImageUrl, 'https://image/article?name=orig')
  assert.equal(article.contentState.blocks[0].text, 'body')
})

test('invalid inputs and absent authors return null; invalid counts stay unknown', () => {
  for (const input of [undefined, null, false, 123, '', [], {}, { result: {} }, envelope({}),
    envelope({ __typename: 'TweetUnavailable' }), envelope({ core: { user_results: { result: {} } } })]) {
    assert.equal(normalizeTwttrResponse(input), null)
  }
  for (const value of ['14.9K', '', ' ', false, NaN, Infinity, -1, 0.5, '9007199254740993', {}, []]) {
    const source = base()
    source.legacy.favorite_count = value
    assert.equal(normalizeTwttrResponse(envelope(source)).counts.favorite, null)
  }
  const source = base()
  delete source.rest_id
  assert.equal(normalizeTwttrResponse(envelope(source), 'fallback').id, 'fallback')
})

test('optional display utilities and adapter entry point isolation', async () => {
  assert.equal(formatCount(14900), '14.9K')
  assert.equal(formatCount(0), '0')
  assert.equal(formatCount(null), '')
  assert.equal(formatCount(1000000), '1M')
  assert.equal(formatProfileImageUrl(user.legacy.profile_image_url_https), 'https://pbs.twimg.com/profile_images/1/avatar_x96.jpg')
  assert.equal(formatProfileImageUrl('https://example.com/profile_images/1/avatar_normal.jpg'), 'https://example.com/profile_images/1/avatar_normal.jpg')
  assert.equal(formatTextHtml('<script>"&\'\r\n'), '&lt;script&gt;&quot;&amp;&#39;<br>')
  assert.deepEqual(Object.keys(await import('twitter-api-normalizer')), [])
  assert.deepEqual(Object.keys(await import('twitter-api-normalizer/twttr')), ['normalizeTwttrResponse'])
})

test('preserves video text links and falls back to a complete legacy size pair', () => {
  const response = loadData('rapid-v2-video')
  const raw = response.result.tweet_result_by_rest_id.result.media_entities[0]
  const video = normalizeTwttrResponse(response).media[0]
  assert.equal(video.shortUrl, raw.url)
  assert.equal(video.displayUrl, raw.display_url)
  assert.notEqual(video.url, video.shortUrl)

  const source = base()
  const photo = { media_url_https: 'https://example.com/photo.jpg',
    sizes: { large: { w: 2048 }, small: { w: 960, h: 720 } } }
  source.legacy.extended_entities = { media: [photo] }
  const dimensions = () => {
    const { width, height } = normalizeTwttrResponse(envelope(source)).media[0]
    return [width, height]
  }
  assert.deepEqual(dimensions(), [960, 720])
  photo.sizes.medium = { w: 1200, h: 900 }
  assert.deepEqual(dimensions(), [1200, 900])
  photo.original_info = { width: 4000, height: 3000 }
  assert.deepEqual(dimensions(), [4000, 3000])
})
