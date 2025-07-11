// =============================================================================
// Author: Vladyslav Zaiets | https://sarmkadan.com
// CTO & Software Architect
// =============================================================================

'use strict';

const { ChatStream } = require('./stream');

const CHAT_ENDPOINT = '/chat/completions';

class ChatCompletions {
  constructor(http) {
    this._http = http;
  }

  /**
   * Creates a chat completion.
   *
   * @param {object} params
   * @param {string} params.model
   * @param {Array}  params.messages
   * @param {number} [params.temperature]
   * @param {number} [params.max_tokens]
   * @param {number} [params.top_p]
   * @param {number} [params.frequency_penalty]
   * @param {number} [params.presence_penalty]
   * @param {string|Array} [params.stop]
   * @param {Array}  [params.tools]
   * @param {string|object} [params.tool_choice]
   * @param {object} [params.response_format]
   * @param {string} [params.user]
   * @param {boolean} [params.stream] - When true, returns a ChatStream
   * @returns {Promise<object|ChatStream>}
   */
  async create(params) {
    const { stream, ...body } = params;

    if (stream) {
      const response = await this._http.request(CHAT_ENDPOINT, {
        method: 'POST',
        body: { ...body, stream: true },
        stream: true,
      });
      return new ChatStream(response);
    }

    return this._http.request(CHAT_ENDPOINT, {
      method: 'POST',
      body,
    });
  }
}

class Chat {
  constructor(http) {
    this.completions = new ChatCompletions(http);
  }
}

module.exports = { Chat, ChatCompletions };
