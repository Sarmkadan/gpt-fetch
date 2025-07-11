// =============================================================================
// Author: Vladyslav Zaiets | https://sarmkadan.com
// CTO & Software Architect
// =============================================================================

'use strict';

class GptFetchError extends Error {
  constructor(message, options = {}) {
    super(message);
    this.name = 'GptFetchError';
    this.status = options.status || null;
    this.code = options.code || null;
    this.param = options.param || null;
    this.type = options.type || null;
    this.headers = options.headers || null;
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, this.constructor);
    }
  }
}

class AuthenticationError extends GptFetchError {
  constructor(message, options = {}) {
    super(message, { ...options, status: options.status || 401 });
    this.name = 'AuthenticationError';
  }
}

class RateLimitError extends GptFetchError {
  constructor(message, options = {}) {
    super(message, { ...options, status: options.status || 429 });
    this.name = 'RateLimitError';
    this.retryAfter = options.retryAfter || null;
  }
}

class APIError extends GptFetchError {
  constructor(message, options = {}) {
    super(message, options);
    this.name = 'APIError';
  }
}

class TimeoutError extends GptFetchError {
  constructor(message = 'Request timed out', options = {}) {
    super(message, options);
    this.name = 'TimeoutError';
    this.code = 'ETIMEDOUT';
  }
}

class NetworkError extends GptFetchError {
  constructor(message, options = {}) {
    super(message, options);
    this.name = 'NetworkError';
  }
}

class BadRequestError extends GptFetchError {
  constructor(message, options = {}) {
    super(message, { ...options, status: options.status || 400 });
    this.name = 'BadRequestError';
  }
}

class NotFoundError extends GptFetchError {
  constructor(message, options = {}) {
    super(message, { ...options, status: options.status || 404 });
    this.name = 'NotFoundError';
  }
}

function createError(status, body, headers) {
  const message = body?.error?.message || `HTTP ${status}`;
  const opts = {
    status,
    code: body?.error?.code || null,
    param: body?.error?.param || null,
    type: body?.error?.type || null,
    headers,
  };

  if (status === 400) return new BadRequestError(message, opts);
  if (status === 401) return new AuthenticationError(message, opts);
  if (status === 404) return new NotFoundError(message, opts);
  if (status === 429) {
    const retryAfter = headers?.get?.('retry-after');
    return new RateLimitError(message, { ...opts, retryAfter: retryAfter ? Number(retryAfter) : null });
  }
  return new APIError(message, opts);
}

module.exports = {
  GptFetchError,
  AuthenticationError,
  RateLimitError,
  APIError,
  TimeoutError,
  NetworkError,
  BadRequestError,
  NotFoundError,
  createError,
};
