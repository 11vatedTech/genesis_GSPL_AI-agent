export {
  createGSPLObjectId,
  generateUUID,
  isValidGSPLObjectId,
  assertGSPLObjectId,
} from './id-generator.js';

export { WORLD_DOMAINS, WORLD_DOMAIN_COUNT, createWorldModel } from './world-domains.js';
export type { WorldModelDomainName, WorldModel } from './world-domains.js';

export { createGSPLObject, isGSPLObject, validateGSPLObject } from './gspl-object.js';
export type {
  GSPLObjectId, GSPLObjectType, WorldModelDomain,
  LifecycleState, ValidationStatus, SyncState,
  ConfidenceLevel, SecurityClassification, DeletionPolicy,
  GSPLObject, GSPLRelationship, GSPLDependency, GSPLConstraint,
  VersionRecord, DecisionRecord, EvolutionTarget,
  PerformanceMetrics, QualityMetrics, ArchitecturalMetrics,
  GSPLValidationError,
} from './gspl-object.js';

export { REALITY_SOURCES, DEFAULT_REALITY_CONFIG } from './reality-types.js';
export type {
  RealitySource, ObservationEvent, NormalizedObservation,
  ConflictRecord, SyncOperation, RealityEngineConfig, RealityEngineState,
} from './reality-types.js';

export { COGNITIVE_LAYERS, COGNITIVE_LAYER_INDEX, createCognitiveState } from './cognitive-types.js';
export type {
  CognitiveLayer, CognitiveState, CognitiveLoopResult,
  PerceptionResult, UnderstandingResult, PlanningResult,
  ExecutionResult, ReflectionResult,
} from './cognitive-types.js';

export { createRuntimeState } from './runtime-types.js';
export type {
  GSPLRuntimeState, KnowledgeExecution, CapabilityRoute,
  ModelRoute, ExecutionContext, ExecutionOutput,
} from './runtime-types.js';

// Cycle 16: deterministic PRNG (xoshiro256**) — seed the whole agent stack.
export {
  createSeedableRng,
  defaultRng,
  splitmix64,
  xoshiro256Next,
  xoshiro256NextInt32,
  xoshiro256NextFloat,
} from './xoshiro256.js';
export type { SeedableRng, Xoshiro256State } from './xoshiro256.js';
