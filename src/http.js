// =============================================================================
// Author: Vladyslav Zaiets | https://sarmkadan.com
// CTO & Software Architect
// =============================================================================

'use strict';

const { createError, TimeoutError, NetworkError } = require('./errors');

const DEFAULT_BASE_URL = 'https://api.openai.com/v1';
const DEFAULT_TIMEOUT  = 60_000;
const DEFAULT_MAX_RETRIES = 2;
const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function retryDelay(attempt, retryAfter) {
  if (retryAfter) return retryAfter * 1000;
  // Exponential backoff: 500ms, 1000ms, 2000ms …
  return Math.min(500 * Math.pow(2, attempt), 8000);
}

class HttpClient {
  constructor(options = {}) {
    this.apiKey     = options.apiKey     || '';
    this.baseURL    = (options.baseURL   || DEFAULT_BASE_URL).replace(/\/$/, '');
    this.timeout    = options.timeout    ?? DEFAULT_TIMEOUT;
    this.maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;
    this.defaultHeaders = options.defaultHeaders || {};
    this.organization  = options.organization  || null;
    this.project       = options.project       || null;
  }

  _buildHeaders(extraHeaders = {}) {
    const headers = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${this.apiKey}`,
      ...this.defaultHeaders,
      ...extraHeaders,
    };
    if (this.organization) headers['OpenAI-Organization'] = this.organization;
    if (this.project)      headers['OpenAI-Project']      = this.project;
    return headers;
  }

  async request(path, options = {}) {
    const { method = 'GET', body, headers: extraHeaders = {}, stream = false } = options;
    const url = `${this.baseURL}${path}`;

    let attempt = 0;

    while (true) {
      const controller = new AbortController();
      const timer = this.timeout > 0
        ? setTimeout(() => controller.abort(), this.timeout)
        : null;

      try {
        const fetchOptions = {
          method,
          headers: this._buildHeaders(extraHeaders),
          signal: controller.signal,
        };

        if (body) {
          fetchOptions.body = JSON.stringify(body);
        }

        const response = await fetch(url, fetchOptions);

        if (timer) clearTimeout(timer);

        // For streaming responses, return the raw response for the caller to handle
        if (stream && response.ok) {
          return response;
        }

        // Read body for error parsing or JSON response
        const text = await response.text();
        let parsed = null;
        try { parsed = text ? JSON.parse(text) : null; } catch { /* non-JSON body */ }

        if (!response.ok) {
          const err = createError(response.status, parsed, response.headers);

          if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
            const retryAfter = response.headers.get('retry-after');
            await sleep(retryDelay(attempt, retryAfter ? Number(retryAfter) : null));
            attempt++;
            continue;
          }

          throw err;
        }

        return parsed;
      } catch (err) {
        if (timer) clearTimeout(timer);

        if (err.name === 'AbortError') {
          throw new TimeoutError(`Request to ${path} timed out after ${this.timeout}ms`);
        }

        // Re-throw errors we created
        if (err.name && err.name !== 'TypeError') throw err;

        // Network-level errors (no response at all)
        if (attempt < this.maxRetries) {
          await sleep(retryDelay(attempt, null));
          attempt++;
          continue;
        }

        throw new NetworkError(`Network error: ${err.message}`);
      }
    }
  }
}

module.exports = { HttpClient };
