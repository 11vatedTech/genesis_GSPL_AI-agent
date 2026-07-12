/**
 * GSPL MODEL ROUTER — MULTI-PROVIDER MODEL ABSTRACTION
 * ======================================================
 * Supports multiple inference providers through a common interface.
 * Routes based on task characteristics, capabilities, and resource constraints.
 * Model-agnostic by design.
 */
import { generateUUID } from '@genesis/core-types';

export interface ModelProvider {
  providerId: string; providerName: string; providerType: 'local' | 'cloud' | 'hybrid';
  models: ModelDescriptor[];
  isAvailable(): boolean;
  getModel(modelId: string): ModelDescriptor | undefined;
  infer(modelId: string, prompt: string, options?: InferOptions): Promise<InferResult>;
}

export interface ModelDescriptor {
  modelId: string; modelName: string; version: string;
  capabilities: string[]; contextWindow: number; maxTokens: number;
  costPerToken?: number; latencyMs?: number; qualityScore: number;
  local: boolean; requiresAuth: boolean;
  inputModalities: string[]; outputModalities: string[];
  metadata: Record<string, unknown>;
}

export interface InferOptions {
  temperature?: number; maxTokens?: number; timeoutMs?: number;
  priority?: 'low' | 'normal' | 'high' | 'critical';
  systemPrompt?: string; responseFormat?: 'text' | 'json';
}

export interface InferResult {
  resultId: string; content: string; modelId: string; providerId: string;
  tokensUsed: { input: number; output: number }; cost: number; latencyMs: number;
  finishReason: 'stop' | 'length' | 'tool_call' | 'error'; error?: string; timestamp: string;
}

export type RoutingStrategy = 'capability_match' | 'lowest_cost' | 'lowest_latency' | 'highest_quality' | 'local_first';

export interface RouteDecision {
  providerId: string; modelId: string; strategy: RoutingStrategy;
  reason: string; score: number;
  alternatives: Array<{ providerId: string; modelId: string; score: number }>;
}

export interface IModelRouter {
  readonly engine_name: string;
  registerProvider(provider: ModelProvider): void;
  unregisterProvider(providerId: string): boolean;
  getProvider(providerId: string): ModelProvider | undefined;
  getAllModels(): Array<{ provider: ModelProvider; model: ModelDescriptor }>;
  findModels(requiredCapabilities: string[]): Array<{ provider: ModelProvider; model: ModelDescriptor }>;
  route(requiredCapabilities: string[], strategy?: RoutingStrategy, constraints?: { maxCost?: number; maxLatencyMs?: number; preferLocal?: boolean }): RouteDecision | null;
  infer(prompt: string, requiredCapabilities: string[], options?: InferOptions & { strategy?: RoutingStrategy; constraints?: { maxCost?: number; maxLatencyMs?: number; preferLocal?: boolean } }): Promise<InferResult | null>;
  getHistory(limit?: number): InferResult[];
  getStats(): Record<string, unknown>;
}

export class ModelRouter implements IModelRouter {
  readonly engine_name = 'modelRouter';
  private providers = new Map<string, ModelProvider>();
  private inferenceHistory: InferResult[] = [];
  private defaultStrategy: RoutingStrategy = 'local_first';

  constructor(config?: { defaultStrategy?: RoutingStrategy }) {
    if (config?.defaultStrategy) this.defaultStrategy = config.defaultStrategy;
  }

  registerProvider(provider: ModelProvider): void { this.providers.set(provider.providerId, provider); }
  unregisterProvider(providerId: string): boolean { return this.providers.delete(providerId); }
  getProvider(providerId: string): ModelProvider | undefined { return this.providers.get(providerId); }

  getAllModels(): Array<{ provider: ModelProvider; model: ModelDescriptor }> {
    const r: Array<{ provider: ModelProvider; model: ModelDescriptor }> = [];
    for (const p of this.providers.values()) for (const m of p.models) r.push({ provider: p, model: m });
    return r;
  }

  findModels(requiredCapabilities: string[]): Array<{ provider: ModelProvider; model: ModelDescriptor }> {
    return this.getAllModels().filter(({ model }) => requiredCapabilities.every(c => model.capabilities.includes(c)));
  }

  route(requiredCapabilities: string[], strategy?: RoutingStrategy, constraints?: { maxCost?: number; maxLatencyMs?: number; preferLocal?: boolean }): RouteDecision | null {
    const s = strategy ?? this.defaultStrategy;
    let candidates = this.findModels(requiredCapabilities);
    if (constraints?.preferLocal) candidates = candidates.filter(c => c.model.local);
    if (constraints?.maxCost !== undefined) candidates = candidates.filter(c => (c.model.costPerToken ?? 0) <= constraints.maxCost!);
    if (constraints?.maxLatencyMs !== undefined) candidates = candidates.filter(c => (c.model.latencyMs ?? 0) <= constraints.maxLatencyMs!);
    if (candidates.length === 0) return null;
    const scored = candidates.map(c => ({ providerId: c.provider.providerId, modelId: c.model.modelId, score: this.score(c.model, s) }));
    scored.sort((a, b) => b.score - a.score);
    const best = scored[0]!;
    return { providerId: best.providerId, modelId: best.modelId, strategy: s, reason: `Selected by ${s} (score: ${best.score.toFixed(2)})`, score: best.score, alternatives: scored.slice(1, 4) };
  }

  async infer(prompt: string, requiredCapabilities: string[], options?: InferOptions & { strategy?: RoutingStrategy; constraints?: { maxCost?: number; maxLatencyMs?: number; preferLocal?: boolean } }): Promise<InferResult | null> {
    const route = this.route(requiredCapabilities, options?.strategy, options?.constraints);
    if (!route) return null;
    const provider = this.providers.get(route.providerId);
    if (!provider) return null;
    const startTime = Date.now();
    try {
      const result = await provider.infer(route.modelId, prompt, options);
      result.latencyMs = Date.now() - startTime;
      this.inferenceHistory.push(result);
      return result;
    } catch (err) {
      if (route.alternatives.length > 0) {
        const alt = route.alternatives[0]!;
        const altP = this.providers.get(alt.providerId);
        if (altP) {
          try { const r = await altP.infer(alt.modelId, prompt, options); r.latencyMs = Date.now() - startTime; this.inferenceHistory.push(r); return r; } catch {}
        }
      }
      const er: InferResult = { resultId: `err_${generateUUID()}`, content: '', modelId: route.modelId, providerId: route.providerId, tokensUsed: { input: 0, output: 0 }, cost: 0, latencyMs: Date.now() - startTime, finishReason: 'error', error: err instanceof Error ? err.message : String(err), timestamp: new Date().toISOString() };
      this.inferenceHistory.push(er);
      return er;
    }
  }

  getHistory(limit?: number): InferResult[] { return limit ? this.inferenceHistory.slice(-limit) : [...this.inferenceHistory]; }

  getStats() {
    return {
      total_providers: this.providers.size, total_models: this.getAllModels().length,
      total_inferences: this.inferenceHistory.length,
      total_cost: Math.round(this.inferenceHistory.reduce((s, r) => s + r.cost, 0) * 10000) / 10000,
      total_tokens: this.inferenceHistory.reduce((s, r) => s + r.tokensUsed.input + r.tokensUsed.output, 0),
      avg_latency_ms: Math.round(this.inferenceHistory.length > 0 ? this.inferenceHistory.reduce((s, r) => s + r.latencyMs, 0) / this.inferenceHistory.length : 0),
      errors: this.inferenceHistory.filter(r => r.finishReason === 'error').length,
      providers: Array.from(this.providers.keys()),
    };
  }

  private score(model: ModelDescriptor, strategy: RoutingStrategy): number {
    switch (strategy) {
      case 'lowest_cost': return 1 / Math.max(0.0001, model.costPerToken ?? 0.001);
      case 'lowest_latency': return 1 / Math.max(1, model.latencyMs ?? 100);
      case 'highest_quality': return model.qualityScore;
      case 'local_first': return (model.local ? 100 : 0) + model.qualityScore * 10;
      default: return model.qualityScore * 10 - (model.costPerToken ?? 0) * 0.1 - (model.latencyMs ?? 0) * 0.001;
    }
  }
}
