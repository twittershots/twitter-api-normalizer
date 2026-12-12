# Twitter API Normalizer — Format Twitter/X API Responses

Normalize Twitter/X API responses into a consistent TypeScript model.

The [TwitterShots screenshot API](https://twittershots.com/docs/api) uses this RapidAPI adapter to normalize Twitter/X API responses before rendering tweet screenshots.

## Quick start

```sh
npm install twitter-api-normalizer
```

Pass the complete JSON response from twttr’s `/tweet-v2` endpoint. The adapter returns a `Tweet` or `null` if it cannot read the tweet or its author.

```ts
import { normalizeTwttrResponse } from 'twitter-api-normalizer/twttr'

const tweet = normalizeTwttrResponse(response)
if (tweet) {
  console.log(tweet.author.username, tweet.fullText ?? tweet.text)
}
```

The adapter preserves original text and media URLs. Counts are numbers, with `null` for missing or invalid values. See [the TypeScript model](./types.ts) for all fields.

## Optional formatting

```ts
import { formatCount } from 'twitter-api-normalizer/format'

formatCount(14900) // '14.9K'
```

The same entry point exports `formatProfileImageUrl` for larger avatars and `formatTextHtml` for escaping plain text and converting line breaks to `<br>`.

## Publishing

Run `npm publish --dry-run` to check the release locally. Both `npm pack` and
`npm publish` compile TypeScript and run the tests before creating the package.

## License

[MIT](./LICENSE)
