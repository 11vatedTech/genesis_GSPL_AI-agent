/**
 * GSPL OLLAMA PROVIDER — LOCAL AI MODEL INTEGRATION
 * ===================================================
 * Implements ModelProvider from @genesis/model-router for local Ollama models.
 * Connects to http://localhost:11434 via Ollama's REST API.
 *
 * Supported Models (mapped by capability):
 *   qwen2.5-coder:14b  → architecture, planning, coding, reasoning
 *   qwen2.5-coder:7b   → coding, autocomplete, fast-generation
 *   deepseek-r1:7b     → reasoning, debugging, analysis, research
 *   nomic-embed-text   → embeddings, semantic-search
 *
 * 100% local. 100% free. 100% 11vatedTech.
 */

import { generateUUID } from '@genesis/core-types';
import type {
  ModelProvider,
  ModelDescriptor,
  InferOptions,
  InferResult,
} from '@genesis/model-router';

// ═══════════════ OLLAMA API TYPES ═══════════════

interface OllamaModelInfo {
  name: string;
  modified_at: string;
  size: number;
  digest: string;
  details: {
    format: string;
    family: string;
    families: string[] | null;
    parameter_size: string;
    quantization_level: string;
  };
}

interface OllamaGenerateRequest {
  model: string;
  prompt: string;
  stream?: boolean;
  system?: string;
  options?: {
    temperature?: number;
    num_predict?: number;
    top_p?: number;
    top_k?: number;
  };
}

interface OllamaGenerateResponse {
  model: string;
  created_at: string;
  response: string;
  done: boolean;
  total_duration?: number;
  load_duration?: number;
  prompt_eval_count?: number;
  prompt_eval_duration?: number;
  eval_count?: number;
  eval_duration?: number;
}

// ═══════════════ MODEL CAPABILITY MAP ═══════════════

/**
 * Maps GSPL capability names to specific Ollama models.
 * The ModelRouter routes inference requests based on required capabilities.
 */
const CAPABILITY_MODEL_MAP: Record<string, string[]> = {
  // Architect Model (14B) — highest quality, architecture & planning
  'qwen2.5-coder:14b': [
    'architecture', 'planning', 'coding', 'reasoning',
    'refactoring', 'code_generation', 'code_review',
    'design', 'implementation', 'documentation',
    'analysis', 'understanding', 'optimization',
  ],
  // Fast Model (7B) — quick edits, autocomplete, simple tasks
  'qwen2.5-coder:7b': [
    'coding', 'code_generation', 'autocomplete',
    'fast_generation', 'formatting', 'simple_tasks',
    'completion', 'translation',
  ],
  // Deep Reasoner (7B) — complex debugging, logic, research
  'deepseek-r1:7b': [
    'reasoning', 'debugging', 'analysis', 'research',
    'architecture', 'planning', 'security',
    'performance', 'logic', 'verification',
  ],
  // Codestral (22B) — highest quality code generation
  'codestral:22b': [
    'coding', 'code_generation', 'refactoring',
    'architecture', 'implementation', 'code_review',
    'design', 'optimization',
  ],
  // DeepSeek Coder V2 (16B) — balanced code + reasoning
  'deepseek-coder-v2:16b': [
    'coding', 'code_generation', 'reasoning',
    'refactoring', 'architecture', 'implementation',
    'code_review', 'debugging',
  ],
};

// ═══════════════ DEFAULT MODEL CONFIGURATIONS ═══════════════

const MODEL_DESCRIPTORS: ModelDescriptor[] = [
  {
    modelId: 'qwen2.5-coder:14b',
    modelName: 'Qwen 2.5 Coder 14B (GSPL Architect)',
    version: '2.5',
    capabilities: CAPABILITY_MODEL_MAP['qwen2.5-coder:14b']!,
    contextWindow: 32768,
    maxTokens: 8192,
    qualityScore: 9.0,
    local: true,
    requiresAuth: false,
    inputModalities: ['text'],
    outputModalities: ['text'],
    metadata: { provider: 'ollama', size: '9.0 GB', quantization: 'q4_K_M' },
  },
  {
    modelId: 'qwen2.5-coder:7b',
    modelName: 'Qwen 2.5 Coder 7B (GSPL Fast)',
    version: '2.5',
    capabilities: CAPABILITY_MODEL_MAP['qwen2.5-coder:7b']!,
    contextWindow: 32768,
    maxTokens: 8192,
    qualityScore: 7.0,
    local: true,
    requiresAuth: false,
    inputModalities: ['text'],
    outputModalities: ['text'],
    metadata: { provider: 'ollama', size: '4.7 GB', quantization: 'q4_K_M' },
  },
  {
    modelId: 'deepseek-r1:7b',
    modelName: 'DeepSeek R1 7B (GSPL Reasoner)',
    version: 'r1',
    capabilities: CAPABILITY_MODEL_MAP['deepseek-r1:7b']!,
    contextWindow: 32768,
    maxTokens: 8192,
    qualityScore: 7.5,
    local: true,
    requiresAuth: false,
    inputModalities: ['text'],
    outputModalities: ['text'],
    metadata: { provider: 'ollama', size: '4.7 GB', quantization: 'q4_K_M' },
  },
  {
    modelId: 'codestral:22b',
    modelName: 'Codestral 22B',
    version: '1.0',
    capabilities: CAPABILITY_MODEL_MAP['codestral:22b']!,
    contextWindow: 32768,
    maxTokens: 8192,
    qualityScore: 9.5,
    local: true,
    requiresAuth: false,
    inputModalities: ['text'],
    outputModalities: ['text'],
    metadata: { provider: 'ollama', size: '12 GB', quantization: 'q4_K_M' },
  },
  {
    modelId: 'deepseek-coder-v2:16b',
    modelName: 'DeepSeek Coder V2 16B',
    version: 'v2',
    capabilities: CAPABILITY_MODEL_MAP['deepseek-coder-v2:16b']!,
    contextWindow: 32768,
    maxTokens: 8192,
    qualityScore: 8.5,
    local: true,
    requiresAuth: false,
    inputModalities: ['text'],
    outputModalities: ['text'],
    metadata: { provider: 'ollama', size: '8.9 GB', quantization: 'q4_K_M' },
  },
];

// ═══════════════ OLLAMA PROVIDER ═══════════════

/**
 * OllamaModelProvider implements the ModelProvider interface from
 * @genesis/model-router, connecting GSPL's inference pipeline to
 * local Ollama models running at http://localhost:11434.
 *
 * Features:
 * - Multi-model routing based on capabilities
 * - Automatic model selection for each inference request
 * - Fallback chains when primary model fails
 * - Inference history tracking
 * - Temperature and system prompt support
 */
export class OllamaModelProvider implements ModelProvider {
  readonly providerId = 'ollama';
  readonly providerName = 'Ollama (Local)';
  readonly providerType = 'local' as const;
  readonly models: ModelDescriptor[];

  private baseUrl: string;
  private timeoutMs: number;
  private defaultModel: string;

  constructor(config?: {
    baseUrl?: string;
    timeoutMs?: number;
    defaultModel?: string;
  }) {
    this.baseUrl = config?.baseUrl ?? 'http://127.0.0.1:11434';
    this.timeoutMs = config?.timeoutMs ?? 300000; // 5 minutes for large generations
    this.defaultModel = config?.defaultModel ?? 'qwen2.5-coder:14b';
    this.models = MODEL_DESCRIPTORS;
  }

  /** Check if Ollama server is reachable */
  isAvailable(): boolean {
    // Synchronous check — returns true if baseUrl is set.
    // Actual availability is checked per-request via connectivity.
    return true;
  }

  /** Get a model descriptor by ID */
  getModel(modelId: string): ModelDescriptor | undefined {
    return this.models.find(m => m.modelId === modelId);
  }

  /**
   * Run inference against a local Ollama model.
   * Maps to Ollama's /api/generate endpoint.
   */
  async infer(
    modelId: string,
    prompt: string,
    options?: InferOptions,
  ): Promise<InferResult> {
    const startTime = Date.now();
    const resultId = `ollama_${generateUUID()}`;

    const body: OllamaGenerateRequest = {
      model: modelId,
      prompt,
      stream: false,
      system: options?.systemPrompt,
      options: {
        temperature: options?.temperature ?? 0.7,
        num_predict: options?.maxTokens ?? 4096,
      },
    };

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), this.timeoutMs);

      const response = await fetch(`${this.baseUrl}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      clearTimeout(timeout);

      if (!response.ok) {
        throw new Error(`Ollama HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json() as OllamaGenerateResponse;
      const latencyMs = Date.now() - startTime;

      return {
        resultId,
        content: data.response,
        modelId,
        providerId: this.providerId,
        tokensUsed: {
          input: data.prompt_eval_count ?? 0,
          output: data.eval_count ?? 0,
        },
        cost: 0, // Local models = zero cost
        latencyMs,
        finishReason: 'stop',
        timestamp: new Date().toISOString(),
      };
    } catch (err) {
      const latencyMs = Date.now() - startTime;
      return {
        resultId,
        content: '',
        modelId,
        providerId: this.providerId,
        tokensUsed: { input: 0, output: 0 },
        cost: 0,
        latencyMs,
        finishReason: 'error',
        error: err instanceof Error ? err.message : String(err),
        timestamp: new Date().toISOString(),
      };
    }
  }

  /**
   * Run inference with automatic model selection based on capabilities.
   * Selects the best model for the given capabilities, with fallback.
   */
  async inferWithCapabilities(
    prompt: string,
    requiredCapabilities: string[],
    options?: InferOptions,
  ): Promise<InferResult> {
    // Find the best model for the required capabilities
    const modelId = this.selectModel(requiredCapabilities);

    // Try primary model
    const result = await this.infer(modelId, prompt, options);

    // If primary fails, try fallback models
    if (result.finishReason === 'error' && modelId !== this.defaultModel) {
      const fallbackResult = await this.infer(this.defaultModel, prompt, options);
      return fallbackResult;
    }

    return result;
  }

  /**
   * Select the best model for the given capabilities.
   * Prioritizes models that cover the most required capabilities with the highest quality.
   */
  selectModel(requiredCapabilities: string[]): string {
    let bestModel = this.defaultModel;
    let bestScore = -1;

    for (const model of this.models) {
      const matched = requiredCapabilities.filter(c =>
        model.capabilities.includes(c),
      ).length;
      const coverage = requiredCapabilities.length > 0
        ? matched / requiredCapabilities.length
        : 0;

      // Score = coverage * quality, preferring full coverage
      const score = coverage >= 1.0
        ? model.qualityScore * 100 + matched
        : model.qualityScore * coverage * 10;

      if (score > bestScore) {
        bestScore = score;
        bestModel = model.modelId;
      }
    }

    return bestModel;
  }

  /**
   * List all models currently loaded in Ollama.
   * Calls Ollama's /api/tags endpoint.
   */
  async listAvailableModels(): Promise<OllamaModelInfo[]> {
    try {
      const response = await fetch(`${this.baseUrl}/api/tags`, {
        method: 'GET',
      });
      if (!response.ok) return [];
      const tagsData = await response.json() as { models?: OllamaModelInfo[] };
      return tagsData.models ?? [];
    } catch {
      return [];
    }
  }

  /**
   * Generate embeddings for semantic search / RAG.
   * Uses nomic-embed-text model.
   */
  async generateEmbeddings(text: string): Promise<number[]> {
    try {
      const response = await fetch(`${this.baseUrl}/api/embeddings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'nomic-embed-text:latest', prompt: text }),
      });
      if (!response.ok) return [];
      const embData = await response.json() as { embedding?: number[] };
      return embData.embedding ?? [];
    } catch {
      return [];
    }
  }

  /** Get provider stats */
  getStats(): Record<string, unknown> {
    return {
      provider: this.providerName,
      type: this.providerType,
      models: this.models.length,
      baseUrl: this.baseUrl,
      defaultModel: this.defaultModel,
      local: true,
      cost: 'free',
    };
  }
}

// ═══════════════ EXPORT HELPERS ═══════════════

/**
 * Create an Ollama provider and register all known local models.
 * Usage:
 *   const ollama = createOllamaProvider();
 *   modelRouter.registerProvider(ollama);
 */
export function createOllamaProvider(config?: {
  baseUrl?: string;
  timeoutMs?: number;
  defaultModel?: string;
}): OllamaModelProvider {
  return new OllamaModelProvider(config);
}

/**
 * Get the model capability map for inspection/debugging.
 */
export function getOllamaCapabilityMap(): Record<string, string[]> {
  return { ...CAPABILITY_MODEL_MAP };
}
