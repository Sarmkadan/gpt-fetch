// =============================================================================
// Author: Vladyslav Zaiets | https://sarmkadan.com
// CTO & Software Architect
// =============================================================================

'use strict';

const assert = require('assert');
const GptFetch = require('..');
const {
  GptFetchError,
  AuthenticationError,
  RateLimitError,
  APIError,
  TimeoutError,
  NetworkError,
  BadRequestError,
  NotFoundError,
  ChatStream,
} = require('..');

// ─── Module exports ────────────────────────────────────────────────────────
assert.strictEqual(typeof GptFetch, 'function', 'default export is a class');
assert.strictEqual(typeof GptFetch.GptFetch, 'function', 'named GptFetch export');
assert.strictEqual(typeof ChatStream, 'function', 'ChatStream exported');
assert.strictEqual(typeof GptFetchError, 'function', 'GptFetchError exported');
assert.strictEqual(typeof AuthenticationError, 'function');
assert.strictEqual(typeof RateLimitError, 'function');
assert.strictEqual(typeof APIError, 'function');
assert.strictEqual(typeof TimeoutError, 'function');
assert.strictEqual(typeof NetworkError, 'function');
assert.strictEqual(typeof BadRequestError, 'function');
assert.strictEqual(typeof NotFoundError, 'function');
console.log('✓ All exports present');

// ─── Constructor ───────────────────────────────────────────────────────────
assert.throws(() => new GptFetch(), /API key/i, 'throws without API key');

const client = new GptFetch({ apiKey: 'sk-test' });
assert.ok(client.chat, 'client.chat present');
assert.ok(client.chat.completions, 'client.chat.completions present');
assert.ok(client.embeddings, 'client.embeddings present');
assert.strictEqual(typeof client.ask, 'function');
assert.strictEqual(typeof client.stream, 'function');
assert.strictEqual(typeof client.conversation, 'function');
assert.strictEqual(typeof client.runTools, 'function');
console.log('✓ Constructor and surface area');

// ─── conversation() ────────────────────────────────────────────────────────
const conv = client.conversation();
assert.ok(Array.isArray(conv.history));
assert.strictEqual(conv.history.length, 0);
assert.strictEqual(typeof conv.send, 'function');
assert.strictEqual(typeof conv.clear, 'function');
console.log('✓ conversation() shape');

// ─── Error hierarchy ───────────────────────────────────────────────────────
const authErr = new AuthenticationError('bad key');
assert.ok(authErr instanceof GptFetchError);
assert.ok(authErr instanceof Error);
assert.strictEqual(authErr.status, 401);

const rlErr = new RateLimitError('rate limited', { retryAfter: 30 });
assert.strictEqual(rlErr.status, 429);
assert.strictEqual(rlErr.retryAfter, 30);

const timeoutErr = new TimeoutError();
assert.strictEqual(timeoutErr.code, 'ETIMEDOUT');
console.log('✓ Error hierarchy and properties');

// ─── Embeddings.cosineSimilarity ──────────────────────────────────────────
const { Embeddings } = require('../src/embeddings');
const sim1 = Embeddings.cosineSimilarity([1, 0], [1, 0]);
assert.strictEqual(sim1, 1, 'identical vectors → similarity 1');

const sim2 = Embeddings.cosineSimilarity([1, 0], [-1, 0]);
assert.strictEqual(sim2, -1, 'opposite vectors → similarity -1');

const sim3 = Embeddings.cosineSimilarity([1, 0], [0, 1]);
assert.ok(Math.abs(sim3) < 1e-10, 'orthogonal vectors → similarity ~0');

assert.throws(
  () => Embeddings.cosineSimilarity([1, 2], [1]),
  /equal length/
);
console.log('✓ Embeddings.cosineSimilarity');

console.log('\nAll tests passed.');
