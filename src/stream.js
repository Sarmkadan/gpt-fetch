// =============================================================================
// Author: Vladyslav Zaiets | https://sarmkadan.com
// CTO & Software Architect
// =============================================================================

'use strict';

const { GptFetchError } = require('./errors');

const DONE_SIGNAL = '[DONE]';

/**
 * Parses a raw SSE line into a data payload string or null.
 */
function parseSseLine(line) {
  if (line.startsWith('data: ')) {
    return line.slice(6).trim();
  }
  return null;
}

/**
 * Reads an SSE stream from a fetch Response and yields parsed delta chunks.
 * Each yielded value is a parsed JSON object (chat completion chunk).
 */
async function* readSseStream(response) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop(); // keep partial line in buffer

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;

        const data = parseSseLine(trimmed);
        if (data === null) continue;
        if (data === DONE_SIGNAL) return;

        try {
          yield JSON.parse(data);
        } catch {
          throw new GptFetchError(`Failed to parse SSE chunk: ${data}`);
        }
      }
    }

    // Flush remaining buffer
    if (buffer.trim()) {
      const data = parseSseLine(buffer.trim());
      if (data && data !== DONE_SIGNAL) {
        try {
          yield JSON.parse(data);
        } catch {
          // ignore malformed trailing data
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}

/**
 * A higher-level streaming wrapper that collects the full response
 * and exposes both iteration and a .text() convenience method.
 */
class ChatStream {
  constructor(response) {
    this._response = response;
    this._chunks = [];
    this._done = false;
    this._iterator = readSseStream(response);
  }

  [Symbol.asyncIterator]() {
    return this._streamChunks();
  }

  async *_streamChunks() {
    for await (const chunk of this._iterator) {
      this._chunks.push(chunk);
      yield chunk;
    }
    this._done = true;
  }

  /**
   * Iterates the entire stream and returns the concatenated text content.
   */
  async text() {
    let result = '';
    for await (const chunk of this) {
      const delta = chunk?.choices?.[0]?.delta?.content;
      if (delta) result += delta;
    }
    return result;
  }

  /**
   * Iterates the entire stream and returns the final assembled message.
   */
  async finalMessage() {
    const chunks = [];
    let role = '';
    let content = '';
    let finishReason = null;
    let id = null;
    let model = null;
    let toolCallsMap = {};

    for await (const chunk of this) {
      chunks.push(chunk);
      if (!id) id = chunk.id;
      if (!model) model = chunk.model;

      const choice = chunk?.choices?.[0];
      if (!choice) continue;

      const delta = choice.delta || {};
      if (delta.role) role = delta.role;
      if (delta.content) content += delta.content;
      if (choice.finish_reason) finishReason = choice.finish_reason;

      // Accumulate tool calls
      if (delta.tool_calls) {
        for (const tc of delta.tool_calls) {
          const idx = tc.index ?? 0;
          if (!toolCallsMap[idx]) {
            toolCallsMap[idx] = { id: tc.id || '', type: tc.type || 'function', function: { name: '', arguments: '' } };
          }
          if (tc.id) toolCallsMap[idx].id = tc.id;
          if (tc.function?.name) toolCallsMap[idx].function.name += tc.function.name;
          if (tc.function?.arguments) toolCallsMap[idx].function.arguments += tc.function.arguments;
        }
      }
    }

    const toolCalls = Object.keys(toolCallsMap).length
      ? Object.values(toolCallsMap).sort((a, b) => a._idx - b._idx)
      : undefined;

    return {
      id,
      object: 'chat.completion',
      model,
      choices: [{
        index: 0,
        message: { role: role || 'assistant', content: content || null, ...(toolCalls ? { tool_calls: toolCalls } : {}) },
        finish_reason: finishReason,
      }],
    };
  }
}

module.exports = { ChatStream, readSseStream };
