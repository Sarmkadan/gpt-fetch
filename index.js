// =============================================================================
// Author: Vladyslav Zaiets | https://sarmkadan.com
// CTO & Software Architect
// =============================================================================

'use strict';

const { GptFetch }   = require('./src/client');
const { ChatStream } = require('./src/stream');
const {
  GptFetchError,
  AuthenticationError,
  RateLimitError,
  APIError,
  TimeoutError,
  NetworkError,
  BadRequestError,
  NotFoundError,
} = require('./src/errors');

module.exports = GptFetch;
module.exports.GptFetch         = GptFetch;
module.exports.ChatStream       = ChatStream;

// Error classes
module.exports.GptFetchError     = GptFetchError;
module.exports.AuthenticationError = AuthenticationError;
module.exports.RateLimitError    = RateLimitError;
module.exports.APIError          = APIError;
module.exports.TimeoutError      = TimeoutError;
module.exports.NetworkError      = NetworkError;
module.exports.BadRequestError   = BadRequestError;
module.exports.NotFoundError     = NotFoundError;
