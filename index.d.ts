// =============================================================================
// Author: Vladyslav Zaiets | https://sarmkadan.com
// CTO & Software Architect
// =============================================================================

export interface GptFetchOptions {
  apiKey?: string;
  baseURL?: string;
  model?: string;
  timeout?: number;
  maxRetries?: number;
  organization?: string;
  project?: string;
  defaultHeaders?: Record<string, string>;
}

export interface Message {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | null;
  name?: string;
  tool_calls?: ToolCall[];
  tool_call_id?: string;
}

export interface ToolCall {
  id: string;
  type: 'function';
  function: {
    name: string;
    arguments: string;
  };
}

export interface Tool {
  type: 'function';
  function: {
    name: string;
    description?: string;
    parameters?: Record<string, unknown>;
    strict?: boolean;
  };
}

export interface ChatCompletionParams {
  model: string;
  messages: Message[];
  temperature?: number;
  max_tokens?: number;
  top_p?: number;
  frequency_penalty?: number;
  presence_penalty?: number;
  stop?: string | string[];
  tools?: Tool[];
  tool_choice?: 'none' | 'auto' | 'required' | { type: 'function'; function: { name: string } };
  response_format?: { type: 'text' | 'json_object' | 'json_schema'; json_schema?: Record<string, unknown> };
  stream?: boolean;
  user?: string;
  n?: number;
  seed?: number;
  logprobs?: boolean;
  top_logprobs?: number;
}

export interface ChatCompletionChunk {
  id: string;
  object: 'chat.completion.chunk';
  created: number;
  model: string;
  choices: Array<{
    index: number;
    delta: Partial<Message>;
    finish_reason: string | null;
  }>;
}

export interface ChatCompletion {
  id: string;
  object: 'chat.completion';
  created: number;
  model: string;
  choices: Array<{
    index: number;
    message: Message;
    finish_reason: string;
    logprobs?: unknown;
  }>;
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

export interface EmbeddingParams {
  input: string | string[];
  model: string;
  encoding_format?: 'float' | 'base64';
  dimensions?: number;
  user?: string;
}

export interface EmbeddingResponse {
  object: 'list';
  data: Array<{
    object: 'embedding';
    index: number;
    embedding: number[];
  }>;
  model: string;
  usage: {
    prompt_tokens: number;
    total_tokens: number;
  };
}

export declare class ChatStream implements AsyncIterable<ChatCompletionChunk> {
  [Symbol.asyncIterator](): AsyncIterator<ChatCompletionChunk>;
  text(): Promise<string>;
  finalMessage(): Promise<ChatCompletion>;
}

export declare class ChatCompletions {
  create(params: ChatCompletionParams & { stream: true }): Promise<ChatStream>;
  create(params: ChatCompletionParams & { stream?: false }): Promise<ChatCompletion>;
  create(params: ChatCompletionParams): Promise<ChatCompletion | ChatStream>;
}

export declare class Chat {
  completions: ChatCompletions;
}

export declare class Embeddings {
  create(params: EmbeddingParams): Promise<EmbeddingResponse>;
  embed(text: string, model?: string): Promise<number[]>;
  embedMany(texts: string[], model?: string): Promise<number[][]>;
  static cosineSimilarity(a: number[], b: number[]): number;
}

export interface Conversation {
  history: Message[];
  send(message: string): Promise<string>;
  clear(): void;
}

export interface RunToolsParams {
  messages: Message[];
  tools: Tool[];
  handlers: Record<string, (args: Record<string, unknown>) => Promise<unknown>>;
  model?: string;
  maxSteps?: number;
}

export interface RunToolsResult {
  messages: Message[];
  finalContent: string | null;
}

export declare class GptFetch {
  chat: Chat;
  embeddings: Embeddings;

  constructor(options?: GptFetchOptions);

  ask(message: string, options?: Partial<ChatCompletionParams>): Promise<string>;
  stream(message: string, options?: Partial<ChatCompletionParams>): Promise<ChatStream>;
  conversation(options?: Partial<ChatCompletionParams>): Conversation;
  runTools(params: RunToolsParams): Promise<RunToolsResult>;
}

// Error classes
export declare class GptFetchError extends Error {
  status: number | null;
  code: string | null;
  param: string | null;
  type: string | null;
}
export declare class AuthenticationError extends GptFetchError {}
export declare class RateLimitError extends GptFetchError {
  retryAfter: number | null;
}
export declare class APIError extends GptFetchError {}
export declare class TimeoutError extends GptFetchError {}
export declare class NetworkError extends GptFetchError {}
export declare class BadRequestError extends GptFetchError {}
export declare class NotFoundError extends GptFetchError {}

export default GptFetch;
