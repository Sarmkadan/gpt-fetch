# @sarmkadan/gpt-fetch

Minimal OpenAI GPT client using native `fetch` — zero dependencies, full TypeScript support.

- **Chat completions** — single turn, multi-turn, streaming
- **Embeddings** — create, batch, cosine similarity
- **Function / tool calling** — with automatic loop runner
- **Structured outputs** — `response_format` passthrough
- **Auto-retry** — exponential backoff on 429 / 5xx
- **Typed errors** — distinct classes for every failure mode

## Install

```bash
npm install @sarmkadan/gpt-fetch
```

Requires Node.js ≥ 18 (native `fetch` must be available).

## Quick start

```js
import GptFetch from '@sarmkadan/gpt-fetch';

const client = new GptFetch({ apiKey: process.env.OPENAI_API_KEY });

const reply = await client.ask('What is the capital of France?');
console.log(reply); // "Paris"
```

CommonJS also works:

```js
const GptFetch = require('@sarmkadan/gpt-fetch');
```

---

## API Reference

### `new GptFetch(options)`

| Option | Type | Default | Description |
|---|---|---|---|
| `apiKey` | `string` | `OPENAI_API_KEY` env | OpenAI API key |
| `baseURL` | `string` | `https://api.openai.com/v1` | Override for proxies / Azure |
| `model` | `string` | `gpt-4o` | Default model for convenience methods |
| `timeout` | `number` | `60000` | Request timeout in ms |
| `maxRetries` | `number` | `2` | Retries on 429/5xx |
| `organization` | `string` | — | OpenAI-Organization header |
| `project` | `string` | — | OpenAI-Project header |
| `defaultHeaders` | `object` | — | Extra headers on every request |

---

### `client.ask(message, [options])` → `Promise<string>`

Send a single message and get the text reply back.

```js
const answer = await client.ask('Explain recursion in one sentence.');
```

Pass any `chat.completions.create` option as the second argument:

```js
const answer = await client.ask('List 3 planets.', {
  model: 'gpt-4o-mini',
  temperature: 0.2,
  max_tokens: 100,
});
```

---

### `client.stream(message, [options])` → `Promise<ChatStream>`

Returns a `ChatStream` you can iterate or collect.

```js
const stream = await client.stream('Write me a haiku.');

// Iterate chunks
for await (const chunk of stream) {
  process.stdout.write(chunk.choices[0]?.delta?.content ?? '');
}

// Or collect the full text
const text = await stream.text();

// Or get the full message object
const msg = await stream.finalMessage();
```

---

### `client.chat.completions.create(params)` → `Promise<ChatCompletion | ChatStream>`

Direct access to the completions API — mirrors the official SDK's interface.

```js
const res = await client.chat.completions.create({
  model: 'gpt-4o',
  messages: [
    { role: 'system', content: 'You are a helpful assistant.' },
    { role: 'user',   content: 'Hello!' },
  ],
  temperature: 0.7,
});

console.log(res.choices[0].message.content);
```

Pass `stream: true` to get a `ChatStream`:

```js
const stream = await client.chat.completions.create({
  model: 'gpt-4o',
  messages: [{ role: 'user', content: 'Count to 5.' }],
  stream: true,
});

for await (const chunk of stream) {
  process.stdout.write(chunk.choices[0]?.delta?.content ?? '');
}
```

---

### `client.conversation([options])` → `Conversation`

Stateful multi-turn conversation helper.

```js
const conv = client.conversation({ model: 'gpt-4o', temperature: 0.5 });

console.log(await conv.send('My name is Alex.'));
console.log(await conv.send('What is my name?')); // "Your name is Alex."

// Inspect history
console.log(conv.history);

// Start over
conv.clear();
```

---

### `client.runTools(params)` → `Promise<RunToolsResult>`

Automatic function-calling loop. Keeps calling your handlers until the model stops requesting tools.

```js
const { finalContent } = await client.runTools({
  messages: [{ role: 'user', content: 'What is 42 * 17, then add 5?' }],
  tools: [
    {
      type: 'function',
      function: {
        name: 'calculate',
        description: 'Evaluate a math expression',
        parameters: {
          type: 'object',
          properties: {
            expression: { type: 'string' },
          },
          required: ['expression'],
        },
      },
    },
  ],
  handlers: {
    calculate: async ({ expression }) => {
      // Never eval untrusted input in production
      return { result: Function(`"use strict"; return (${expression})`)() };
    },
  },
});

console.log(finalContent);
```

| Param | Type | Description |
|---|---|---|
| `messages` | `Message[]` | Initial message array |
| `tools` | `Tool[]` | Tool definitions |
| `handlers` | `object` | `{ fnName: async (args) => result }` |
| `model` | `string` | Overrides client default |
| `maxSteps` | `number` | Safety cap, default `10` |

---

### `client.embeddings.create(params)` → `Promise<EmbeddingResponse>`

```js
const res = await client.embeddings.create({
  model: 'text-embedding-3-small',
  input: 'The quick brown fox',
});

console.log(res.data[0].embedding); // number[]
```

### `client.embeddings.embed(text, [model])` → `Promise<number[]>`

Convenience wrapper — returns the vector directly.

```js
const vec = await client.embeddings.embed('Hello world');
```

### `client.embeddings.embedMany(texts, [model])` → `Promise<number[][]>`

```js
const vecs = await client.embeddings.embedMany(['cat', 'dog', 'car']);
```

### `Embeddings.cosineSimilarity(a, b)` → `number`

Static utility for comparing two vectors.

```js
const sim = GptFetch.Embeddings.cosineSimilarity(vecA, vecB);
console.log(sim); // 0.87
```

Or via the instance:

```js
const { Embeddings } = require('@sarmkadan/gpt-fetch');
const sim = Embeddings.cosineSimilarity(vecA, vecB);
```

---

## Error handling

```js
const {
  GptFetchError,
  AuthenticationError,
  RateLimitError,
  APIError,
  TimeoutError,
  NetworkError,
  BadRequestError,
  NotFoundError,
} = require('@sarmkadan/gpt-fetch');

try {
  const reply = await client.ask('Hi');
} catch (err) {
  if (err instanceof RateLimitError) {
    console.log('Rate limited. Retry after:', err.retryAfter, 'seconds');
  } else if (err instanceof AuthenticationError) {
    console.log('Invalid API key');
  } else if (err instanceof TimeoutError) {
    console.log('Request timed out');
  } else if (err instanceof GptFetchError) {
    console.log(err.status, err.code, err.message);
  }
}
```

All errors expose:

| Property | Type | Description |
|---|---|---|
| `message` | `string` | Human-readable message from the API |
| `status` | `number\|null` | HTTP status code |
| `code` | `string\|null` | OpenAI error code |
| `param` | `string\|null` | Offending parameter |
| `type` | `string\|null` | OpenAI error type |

`RateLimitError` additionally exposes `retryAfter` (seconds from `Retry-After` header).

---

## Using with Azure OpenAI

```js
const client = new GptFetch({
  apiKey: process.env.AZURE_OPENAI_KEY,
  baseURL: 'https://YOUR-RESOURCE.openai.azure.com/openai/deployments/YOUR-DEPLOYMENT',
});
```

## Using with a local proxy (e.g. LiteLLM, Ollama)

```js
const client = new GptFetch({
  apiKey: 'local',
  baseURL: 'http://localhost:4000/v1',
  model: 'llama3',
});
```

---

## License

MIT © [Vladyslav Zaiets](https://sarmkadan.com)
