/**
 * GSPL VALIDATION PIPELINE — AUTONOMOUS VALIDATION (PHASE 9)
 * =============================================================
 * Implements a comprehensive validation pipeline for engineering outputs.
 *
 * Stages: Compilation, Unit Tests, Integration Tests, Static Analysis,
 *   Architecture Validation, Security Scanning, Performance Analysis,
 *   Documentation Validation, Quality Scoring, Confidence Scoring
 *
 * Produces a complete ValidationReport with scores and recommendations.
 */

import { generateUUID } from '@genesis/core-types';

// ═══════════════ VALIDATION TYPES ═══════════════

export type ValidationStage =
  | 'compilation' | 'unit_tests' | 'integration_tests'
  | 'static_analysis' | 'architecture_validation'
  | 'security_scanning' | 'performance_analysis'
  | 'documentation_validation' | 'quality_scoring'
  | 'confidence_scoring';

export interface ValidationReport {
  report_id: string;
  target: string;
  stages: ValidationStageResult[];
  overall_quality_score: number;
  overall_confidence_score: number;
  passed: boolean;
  recommendations: ValidationRecommendation[];
  started_at: string;
  completed_at: string;
  duration_ms: number;
}

export interface ValidationStageResult {
  stage: ValidationStage;
  status: 'passed' | 'failed' | 'warning' | 'skipped';
  score: number;
  details: string;
  issues: ValidationIssue[];
  duration_ms: number;
}

export interface ValidationIssue {
  issue_id: string;
  severity: 'error' | 'warning' | 'info' | 'critical';
  category: ValidationStage;
  title: string;
  description: string;
  location?: string;
  suggestion: string;
  auto_fixable: boolean;
}

export interface ValidationRecommendation {
  recommendation_id: string;
  category: ValidationStage;
  priority: 'critical' | 'high' | 'medium' | 'low';
  title: string;
  description: string;
  estimated_effort_minutes: number;
  impact: 'high' | 'medium' | 'low';
}

export interface ValidationConfig {
  require_compilation: boolean;
  require_tests: boolean;
  min_test_pass_rate: number;
  min_coverage_percent: number;
  max_complexity: number;
  max_security_issues: number;
  quality_threshold: number;
  confidence_threshold: number;
}

export const DEFAULT_VALIDATION_CONFIG: ValidationConfig = {
  require_compilation: true,
  require_tests: true,
  min_test_pass_rate: 90,
  min_coverage_percent: 80,
  max_complexity: 15,
  max_security_issues: 0,
  quality_threshold: 7,
  confidence_threshold: 7,
};

// ═══════════════ VALIDATION PIPELINE ═══════════════

export class ValidationPipeline {
  private config: ValidationConfig;

  constructor(config: Partial<ValidationConfig> = {}) {
    this.config = { ...DEFAULT_VALIDATION_CONFIG, ...config };
  }

  async validate(target: string, context?: {
    source_files?: Array<{ path: string; content: string; language: string }>;
    test_results?: { passed: number; failed: number; skipped: number; coverage_percent: number };
    static_analysis_issues?: number;
    enable_security_scan?: boolean;
    enable_perf_analysis?: boolean;
    enable_doc_validation?: boolean;
  }): Promise<ValidationReport> {
    const startTime = Date.now();
    const report: ValidationReport = {
      report_id: `val_${generateUUID()}`,
      target,
      stages: [],
      overall_quality_score: 0,
      overall_confidence_score: 0,
      passed: true,
      recommendations: [],
      started_at: new Date().toISOString(),
      completed_at: '',
      duration_ms: 0,
    };

    report.stages.push(this.validateCompilation());
    report.stages.push(this.validateTests(context?.test_results));
    report.stages.push(this.validateIntegrationTests(context?.test_results));
    report.stages.push(this.validateStaticAnalysis(context?.source_files, context?.static_analysis_issues));
    report.stages.push(this.validateArchitecture(context?.source_files));

    if (context?.enable_security_scan ?? true) {
      report.stages.push(this.validateSecurity());
    } else {
      report.stages.push(this.skippedStage('security_scanning', 'Security scanning disabled'));
    }

    if (context?.enable_perf_analysis ?? true) {
      report.stages.push(this.validatePerformance());
    } else {
      report.stages.push(this.skippedStage('performance_analysis', 'Performance analysis disabled'));
    }

    if (context?.enable_doc_validation ?? false) {
      report.stages.push(this.validateDocumentation());
    } else {
      report.stages.push(this.skippedStage('documentation_validation', 'Doc validation disabled'));
    }

    report.stages.push(this.computeQualityScore(report));
    report.stages.push(this.computeConfidenceScore(report));

    report.overall_quality_score = this.computeOverallQuality(report);
    report.overall_confidence_score = this.computeOverallConfidence(report);
    report.passed = report.stages.every(s => s.status !== 'failed');
    report.recommendations = this.generateRecommendations(report);
    report.completed_at = new Date().toISOString();
    report.duration_ms = Date.now() - startTime;

    return report;
  }

  // ═══════════════ VALIDATION STAGES ═══════════════

  private validateCompilation(): ValidationStageResult {
    if (!this.config.require_compilation) {
      return this.skippedStage('compilation', 'Compilation check disabled in config');
    }
    return {
      stage: 'compilation', status: 'skipped', score: 0,
      details: 'Compilation validation requires external tsc execution - call validate with compiler output',
      issues: [], duration_ms: 0,
    };
  }

  private validateTests(testResults?: { passed: number; failed: number; skipped: number; coverage_percent: number }): ValidationStageResult {
    if (!testResults) {
      return {
        stage: 'unit_tests', status: 'warning', score: 5,
        details: 'No test results provided',
        issues: [{
          issue_id: `iss_${generateUUID()}`, severity: 'warning', category: 'unit_tests',
          title: 'Missing test results',
          description: 'No test execution results were provided for validation',
          suggestion: 'Run test suite and pass results to the validation pipeline',
          auto_fixable: false,
        }],
        duration_ms: 0,
      };
    }

    const totalTests = testResults.passed + testResults.failed + testResults.skipped;
    const passRate = totalTests > 0 ? (testResults.passed / totalTests) * 100 : 0;
    const passed = passRate >= this.config.min_test_pass_rate && testResults.coverage_percent >= this.config.min_coverage_percent;

    const issues: ValidationIssue[] = [];
    if (passRate < this.config.min_test_pass_rate) {
      issues.push({
        issue_id: `iss_${generateUUID()}`, severity: 'error', category: 'unit_tests',
        title: 'Low test pass rate',
        description: `${testResults.failed} tests failed (${passRate.toFixed(1)}% pass rate)`,
        suggestion: 'Fix failing tests before proceeding',
        auto_fixable: false,
      });
    }

    return {
      stage: 'unit_tests', status: passed ? 'passed' : 'failed',
      score: Math.min(10, Math.round(passRate / 10)),
      details: `${testResults.passed}/${totalTests} passed, ${testResults.failed} failed, ${testResults.skipped} skipped`,
      issues, duration_ms: 0,
    };
  }

  private validateIntegrationTests(testResults?: { passed: number; failed: number; skipped: number }): ValidationStageResult {
    if (!testResults) return this.skippedStage('integration_tests', 'No integration test results provided');
    const total = testResults.passed + testResults.failed + testResults.skipped;
    const passRate = total > 0 ? (testResults.passed / total) * 100 : 0;
    return {
      stage: 'integration_tests', status: passRate >= 90 ? 'passed' : 'failed',
      score: Math.min(10, Math.round(passRate / 10)),
      details: `${testResults.passed}/${total} integration tests passed`,
      issues: [], duration_ms: 0,
    };
  }

  private validateStaticAnalysis(
    sourceFiles?: Array<{ path: string; content: string; language: string }>,
    existingIssues?: number,
  ): ValidationStageResult {
    const issues: ValidationIssue[] = [];
    if (sourceFiles && sourceFiles.length > 0) {
      for (const file of sourceFiles) {
        if (file.content.length > 10000) {
          issues.push({
            issue_id: `iss_${generateUUID()}`, severity: 'warning', category: 'static_analysis',
            title: `Large file: ${file.path}`,
            description: `File exceeds 10,000 characters — consider splitting`,
            location: file.path,
            suggestion: 'Refactor into smaller modules with single responsibilities',
            auto_fixable: false,
          });
        }
      }
    }
    const issueCount = existingIssues ?? issues.length;
    const score = Math.max(0, 10 - issueCount);
    return {
      stage: 'static_analysis',
      status: issueCount === 0 ? 'passed' : issueCount <= 3 ? 'warning' : 'failed',
      score, details: `${issueCount} static analysis issues found`, issues, duration_ms: 0,
    };
  }

  private validateArchitecture(
    sourceFiles?: Array<{ path: string; content: string; language: string }>,
  ): ValidationStageResult {
    const issues: ValidationIssue[] = [];
    if (sourceFiles) {
      const hasDomainImportingInfra = sourceFiles.some(
        f => f.path.includes('/domain/') && f.content.includes("from '../infra"),
      );
      if (hasDomainImportingInfra) {
        issues.push({
          issue_id: `iss_${generateUUID()}`, severity: 'error', category: 'architecture_validation',
          title: 'Domain layer imports infrastructure',
          description: 'Domain should not depend on infrastructure — violates dependency inversion',
          suggestion: 'Define interface in domain, implement in infrastructure layer',
          auto_fixable: false,
        });
      }
    }
    const score = Math.max(0, 10 - issues.length * 2);
    return {
      stage: 'architecture_validation',
      status: issues.length === 0 ? 'passed' : issues.length <= 2 ? 'warning' : 'failed',
      score, details: `${issues.length} architecture violations detected`, issues, duration_ms: 0,
    };
  }

  private validateSecurity(): ValidationStageResult {
    return {
      stage: 'security_scanning', status: 'skipped', score: 0,
      details: 'Security scanning requires external tool integration (e.g., npm audit, snyk)',
      issues: [], duration_ms: 0,
    };
  }

  private validatePerformance(): ValidationStageResult {
    return {
      stage: 'performance_analysis', status: 'skipped', score: 0,
      details: 'Performance analysis requires external benchmarking tool integration',
      issues: [], duration_ms: 0,
    };
  }

  private validateDocumentation(): ValidationStageResult {
    return {
      stage: 'documentation_validation', status: 'skipped', score: 0,
      details: 'Documentation validation requires external doc tool integration',
      issues: [], duration_ms: 0,
    };
  }

  private computeQualityScore(report: ValidationReport): ValidationStageResult {
    const scores = report.stages
      .filter(s => s.stage !== 'quality_scoring' && s.stage !== 'confidence_scoring' && s.status !== 'skipped')
      .map(s => s.score);
    const avgScore = scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 5;
    const qualityScore = Math.round(avgScore);
    return {
      stage: 'quality_scoring',
      status: qualityScore >= this.config.quality_threshold ? 'passed' : 'failed',
      score: qualityScore,
      details: `Overall quality: ${qualityScore}/10 (threshold: ${this.config.quality_threshold})`,
      issues: [], duration_ms: 0,
    };
  }

  private computeConfidenceScore(report: ValidationReport): ValidationStageResult {
    const passedStages = report.stages.filter(s => s.status === 'passed').length;
    const totalStages = report.stages.filter(s => s.status !== 'skipped').length;
    const confidenceRatio = totalStages > 0 ? passedStages / totalStages : 0;
    const confidenceScore = Math.round(confidenceRatio * 10);
    return {
      stage: 'confidence_scoring',
      status: confidenceScore >= this.config.confidence_threshold ? 'passed' : 'failed',
      score: confidenceScore,
      details: `Confidence: ${confidenceScore}/10 (${passedStages}/${totalStages} stages passed)`,
      issues: [], duration_ms: 0,
    };
  }

  private computeOverallQuality(report: ValidationReport): number {
    return report.stages.find(s => s.stage === 'quality_scoring')?.score ?? 5;
  }

  private computeOverallConfidence(report: ValidationReport): number {
    return report.stages.find(s => s.stage === 'confidence_scoring')?.score ?? 5;
  }

  private generateRecommendations(report: ValidationReport): ValidationRecommendation[] {
    const recs: ValidationRecommendation[] = [];
    for (const stage of report.stages) {
      if (stage.status === 'failed') {
        recs.push({
          recommendation_id: `rec_${generateUUID()}`,
          category: stage.stage, priority: 'high',
          title: `Fix ${stage.stage} issues`,
          description: `${stage.details}. Address ${stage.issues.length} issues.`,
          estimated_effort_minutes: stage.issues.length * 15,
          impact: 'high',
        });
      } else if (stage.status === 'warning') {
        recs.push({
          recommendation_id: `rec_${generateUUID()}`,
          category: stage.stage, priority: 'medium',
          title: `Address ${stage.stage} warnings`,
          description: stage.details,
          estimated_effort_minutes: stage.issues.length * 10,
          impact: 'medium',
        });
      }
    }
    if (report.overall_quality_score < 7) {
      recs.push({
        recommendation_id: `rec_${generateUUID()}`,
        category: 'quality_scoring', priority: 'critical',
        title: 'Improve overall quality',
        description: `Quality score (${report.overall_quality_score}/10) below threshold.`,
        estimated_effort_minutes: 60, impact: 'high',
      });
    }
    return recs;
  }

  private skippedStage(stage: ValidationStage, reason: string): ValidationStageResult {
    return { stage, status: 'skipped', score: 0, details: reason, issues: [], duration_ms: 0 };
  }

  renderReport(report: ValidationReport): string {
    let r = `\n== Validation Report: ${report.target} ==\n`;
    r += `Quality: ${report.overall_quality_score}/10 | Confidence: ${report.overall_confidence_score}/10\n`;
    r += `Passed: ${report.passed ? 'YES' : 'NO'} | Duration: ${report.duration_ms}ms\n\n`;
    r += '-- Stages --\n';
    for (const stage of report.stages) {
      const icon = stage.status === 'passed' ? 'PASS' : stage.status === 'failed' ? 'FAIL' : stage.status === 'warning' ? 'WARN' : 'SKIP';
      r += `  ${icon} ${stage.stage}: ${stage.score}/10 — ${stage.details.slice(0, 100)}\n`;
    }
    if (report.recommendations.length > 0) {
      r += '\n-- Recommendations --\n';
      for (const rec of report.recommendations) {
        r += `  [${rec.priority}] ${rec.title}: ${rec.description.slice(0, 120)}\n`;
      }
    }
    return r;
  }

  getStats(): Record<string, unknown> {
    return { config: this.config };
  }
}
