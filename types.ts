/** Source-neutral fields shared by adapters. Missing counts remain null. */
export interface TweetCounts {
  favorite: number | null
  reply: number | null
  retweet: number | null
  quote: number | null
  bookmark: number | null
  view: number | null
}

export interface TweetAuthor {
  id: string
  name: string
  username: string
  profileImageUrl: string
  profileImageShape: string
  isBlueVerified: boolean
  verifiedType: string
  badgeUrl?: string
}

export interface VideoVariant {
  contentType: string
  url: string
  bitrate?: number
}

export interface TweetMedia {
  id: string
  type: string
  /** Original image URL or video thumbnail URL; no size substitution. */
  url: string
  /** Short link embedded in tweet text (typically t.co). */
  shortUrl?: string
  displayUrl?: string
  expandedUrl?: string
  width?: number
  height?: number
  altText?: string
  durationMillis?: number
  videoUrl?: string
  variants: VideoVariant[]
}

/** Rich entity data is preserved without HTML rendering or offset changes. */
export type TweetEntities = Readonly<Record<string, unknown>>

export interface TweetArticle {
  id: string
  title: string
  previewText: string
  coverImageUrl?: string
  contentState?: Readonly<Record<string, unknown>>
  mediaEntities: readonly unknown[]
}

export interface TweetPollChoice {
  label: string
  count: number | null
}

export interface TweetCard {
  id: string
  type: 'link' | 'poll' | 'grok_share' | 'unknown'
  url?: string
  domain?: string
  title?: string
  description?: string
  imageUrl?: string
  choices?: TweetPollChoice[]
  totalVotes?: number | null
  endDatetimeUtc?: string
  countsAreFinal?: boolean
  /** Parsed unified card data, including Grok conversations when present. */
  data?: Readonly<Record<string, unknown>>
  raw: Readonly<Record<string, unknown>>
}

export interface Tweet {
  id: string
  author: TweetAuthor
  /** Upstream details/legacy text, falling back to NoteTweet text. Unmodified. */
  text: string
  /** NoteTweet's full text, when supplied. */
  fullText?: string
  lang: string
  /** ISO for millisecond timestamps; legacy timestamp strings are preserved. */
  createdAt: string
  counts: TweetCounts
  entities: TweetEntities
  richtext?: Readonly<Record<string, unknown>>
  inlineMedia: readonly unknown[]
  displayTextRange?: readonly number[]
  media: TweetMedia[]
  card: TweetCard | null
  article: TweetArticle | null
  isExpandable: boolean
  isQuoteStatus: boolean
  quotedStatus?: Tweet
  isRetweetedStatus: boolean
  retweetedBy?: TweetAuthor
}
