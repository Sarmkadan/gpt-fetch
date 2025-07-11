// =============================================================================
// Author: Vladyslav Zaiets | https://sarmkadan.com
// CTO & Software Architect
// =============================================================================

'use strict';

const { HttpClient } = require('./http');
const { Chat } = require('./chat');
const { Embeddings } = require('./embeddings');

/**
 * GptFetch — minimal OpenAI client using native fetch.
 *
 * @example
 * const client = new GptFetch({ apiKey: process.env.OPENAI_API_KEY });
 * const res = await client.chat.completions.create({
 *   model: 'gpt-4o',
 *   messages: [{ role: 'user', content: 'Hello!' }],
 * });
 */
class GptFetch {
  /**
   * @param {object} options
   * @param {string}  options.apiKey        - OpenAI API key (or OPENAI_API_KEY env var)
   * @param {string}  [options.baseURL]     - Override API base URL
   * @param {string}  [options.model]       - Default model for convenience methods
   * @param {number}  [options.timeout]     - Request timeout in ms (default: 60000)
   * @param {number}  [options.maxRetries]  - Max retry attempts (default: 2)
   * @param {string}  [options.organization]- OpenAI organization ID
   * @param {string}  [options.project]     - OpenAI project ID
   * @param {object}  [options.defaultHeaders] - Extra headers for every request
   */
  constructor(options = {}) {
    const apiKey = options.apiKey || (typeof process !== 'undefined' && process.env?.OPENAI_API_KEY) || '';

    if (!apiKey) {
      throw new Error(
        'An API key must be provided via options.apiKey or the OPENAI_API_KEY environment variable.'
      );
    }

    this._defaultModel = options.model || 'gpt-4o';
    this._http = new HttpClient({
      apiKey,
      baseURL:        options.baseURL,
      timeout:        options.timeout,
      maxRetries:     options.maxRetries,
      organization:   options.organization,
      project:        options.project,
      defaultHeaders: options.defaultHeaders,
    });

    this.chat       = new Chat(this._http);
    this.embeddings = new Embeddings(this._http);
  }

  // ─── Convenience helpers ───────────────────────────────────────────────────

  /**
   * Send a single user message and return the assistant's text reply.
   *
   * @param {string} message
   * @param {object} [options] - Overrides passed to chat.completions.create
   * @returns {Promise<string>}
   */
  async ask(message, options = {}) {
    const res = await this.chat.completions.create({
      model: this._defaultModel,
      ...options,
      messages: [{ role: 'user', content: message }],
    });
    return res.choices[0].message.content;
  }

  /**
   * Stream a single user message and return a ChatStream.
   *
   * @param {string} message
   * @param {object} [options]
   * @returns {Promise<ChatStream>}
   */
  async stream(message, options = {}) {
    return this.chat.completions.create({
      model: this._defaultModel,
      ...options,
      messages: [{ role: 'user', content: message }],
      stream: true,
    });
  }

  /**
   * Multi-turn conversation helper.
   * Returns an object with .send() to continue the conversation.
   *
   * @param {object} [options] - Passed to chat.completions.create
   * @returns {{ send: Function, history: Array, clear: Function }}
   */
  conversation(options = {}) {
    const history = [];
    const client  = this;

    return {
      history,

      async send(message) {
        history.push({ role: 'user', content: message });
        const res = await client.chat.completions.create({
          model: client._defaultModel,
          ...options,
          messages: history,
        });
        const reply = res.choices[0].message;
        history.push(reply);
        return reply.content;
      },

      clear() {
        history.length = 0;
      },
    };
  }

  /**
   * Run a function-calling loop until the model stops requesting tool calls.
   * Automatically invokes handler functions and feeds results back.
   *
   * @param {object} params
   * @param {Array}   params.messages
   * @param {Array}   params.tools
   * @param {object}  params.handlers  - Map of { functionName: async (args) => result }
   * @param {string}  [params.model]
   * @param {number}  [params.maxSteps] - Safety cap on tool-call rounds (default: 10)
   * @returns {Promise<{ messages: Array, finalContent: string|null }>}
   */
  async runTools({ messages, tools, handlers, model, maxSteps = 10 }) {
    const msgs = [...messages];
    let steps = 0;

    while (steps < maxSteps) {
      const res = await this.chat.completions.create({
        model: model || this._defaultModel,
        messages: msgs,
        tools,
        tool_choice: 'auto',
      });

      const choice = res.choices[0];
      msgs.push(choice.message);

      if (choice.finish_reason !== 'tool_calls') {
        return { messages: msgs, finalContent: choice.message.content };
      }

      // Process every tool call in parallel
      const toolResults = await Promise.all(
        choice.message.tool_calls.map(async (tc) => {
          const handler = handlers[tc.function.name];
          let content;
          if (!handler) {
            content = JSON.stringify({ error: `No handler for "${tc.function.name}"` });
          } else {
            try {
              let args;
              try { args = JSON.parse(tc.function.arguments); } catch { args = {}; }
              const result = await handler(args);
              content = typeof result === 'string' ? result : JSON.stringify(result);
            } catch (err) {
              content = JSON.stringify({ error: err.message });
            }
          }
          return { role: 'tool', tool_call_id: tc.id, content };
        })
      );

      msgs.push(...toolResults);
      steps++;
    }

    throw new Error(`runTools exceeded maxSteps (${maxSteps})`);
  }
}

module.exports = { GptFetch };
