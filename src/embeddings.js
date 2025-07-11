// =============================================================================
// Author: Vladyslav Zaiets | https://sarmkadan.com
// CTO & Software Architect
// =============================================================================

'use strict';

const EMBEDDINGS_ENDPOINT = '/embeddings';

class Embeddings {
  constructor(http) {
    this._http = http;
  }

  /**
   * Creates an embedding vector for the given input.
   *
   * @param {object} params
   * @param {string|Array<string>} params.input  - Text or array of texts
   * @param {string} params.model                - Embedding model (e.g. "text-embedding-3-small")
   * @param {string} [params.encoding_format]    - "float" or "base64"
   * @param {number} [params.dimensions]         - Output dimensions (model-dependent)
   * @param {string} [params.user]
   * @returns {Promise<object>}
   */
  async create(params) {
    return this._http.request(EMBEDDINGS_ENDPOINT, {
      method: 'POST',
      body: params,
    });
  }

  /**
   * Convenience: returns just the embedding float array for a single input.
   *
   * @param {string} text
   * @param {string} [model]
   * @returns {Promise<number[]>}
   */
  async embed(text, model = 'text-embedding-3-small') {
    const res = await this.create({ input: text, model, encoding_format: 'float' });
    return res.data[0].embedding;
  }

  /**
   * Convenience: returns an array of embedding float arrays for multiple inputs.
   *
   * @param {string[]} texts
   * @param {string} [model]
   * @returns {Promise<number[][]>}
   */
  async embedMany(texts, model = 'text-embedding-3-small') {
    const res = await this.create({ input: texts, model, encoding_format: 'float' });
    return res.data.map(d => d.embedding);
  }

  /**
   * Cosine similarity between two embedding vectors.
   *
   * @param {number[]} a
   * @param {number[]} b
   * @returns {number} value in [-1, 1]
   */
  static cosineSimilarity(a, b) {
    if (a.length !== b.length) throw new Error('Vectors must have equal length');
    let dot = 0, magA = 0, magB = 0;
    for (let i = 0; i < a.length; i++) {
      dot  += a[i] * b[i];
      magA += a[i] * a[i];
      magB += b[i] * b[i];
    }
    const denom = Math.sqrt(magA) * Math.sqrt(magB);
    return denom === 0 ? 0 : dot / denom;
  }
}

module.exports = { Embeddings };
