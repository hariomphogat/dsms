// Student dropout/failure risk model.
//
// A logistic regression is trained on a generated, representative dataset
// of student trajectories (in a real deployment this would be years of
// historical graduate outcomes). The trained model then scores current
// students and explains each prediction feature-by-feature.

import {
  trainLogisticRegression,
  predictProba,
  evaluate,
  standardizeRow,
  type LogisticModel,
  type Metrics,
} from "./logistic-regression";
import {
  extractFeatures,
  FEATURE_NAMES,
  type FeatureRecord,
} from "./features";

export type RiskBand = "Low" | "Medium" | "High";
export type RiskResult = { score: number; band: RiskBand };

export type RiskContribution = {
  feature: string;
  value: number;
  impact: number; // signed contribution to the risk logit
};

export type DetailedRisk = RiskResult & {
  contributions: RiskContribution[];
};

export type ModelInfo = {
  featureNames: string[];
  weights: number[];
  bias: number;
  metrics: Metrics;
  trainingSamples: number;
  trainedAt: string;
};

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

// Seeded PRNG (mulberry32) — reproducible training data.
function mulberry32(seed: number): () => number {
  let state = seed;
  return function () {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a labelled training set. Each row is a feature vector; the
 * label (1 = at risk of failure/dropout) is drawn probabilistically from
 * an underlying relationship plus noise, so the data is learnable but not
 * trivially separable — as real academic data would be.
 */
export function generateTrainingSet(
  n: number,
  seed: number,
): { X: number[][]; y: number[] } {
  const rand = mulberry32(seed);
  const X: number[][] = [];
  const y: number[] = [];
  for (let i = 0; i < n; i++) {
    const ability = rand(); // 0 (weak) .. 1 (strong)
    const avgAtt = clamp(35 + ability * 60 + (rand() - 0.5) * 18, 20, 100);
    const minAtt = clamp(avgAtt - rand() * 22, 10, 100);
    const avgAsg = clamp(30 + ability * 62 + (rand() - 0.5) * 20, 10, 100);
    const avgPrj = clamp(30 + ability * 62 + (rand() - 0.5) * 20, 10, 100);
    const trend = (ability - 0.5) * 8 + (rand() - 0.5) * 6;
    const lowSem =
      avgAsg < 55 || avgPrj < 55 ? Math.floor(rand() * 3) : 0;

    const performance =
      (avgAtt / 100) * 0.4 + (avgAsg / 100) * 0.3 + (avgPrj / 100) * 0.3;
    let p = 1 - performance;
    p += trend < 0 ? 0.12 : -0.05;
    p += lowSem * 0.08;
    // Observed risk = underlying risk + observation noise.
    const observedRisk = clamp(p + (rand() - 0.5) * 0.2, 0, 1);

    X.push([avgAtt, minAtt, avgAsg, avgPrj, trend, lowSem]);
    // At-risk label: the observed risk crosses the 0.5 decision threshold.
    y.push(observedRisk >= 0.5 ? 1 : 0);
  }
  return { X, y };
}

type TrainedModel = {
  model: LogisticModel;
  metrics: Metrics;
  trainingSamples: number;
  trainedAt: string;
};

const TRAINING_SIZE = 600;
const TRAINING_SEED = 20260522;

let cached: TrainedModel | null = null;

function trainModel(): TrainedModel {
  const { X, y } = generateTrainingSet(TRAINING_SIZE, TRAINING_SEED);
  const split = Math.floor(X.length * 0.8);
  const model = trainLogisticRegression(
    X.slice(0, split),
    y.slice(0, split),
    { learningRate: 0.3, epochs: 1200, l2: 0.12 },
  );
  const metrics = evaluate(model, X.slice(split), y.slice(split));
  return {
    model,
    metrics,
    trainingSamples: split,
    trainedAt: new Date().toISOString(),
  };
}

function getModel(): TrainedModel {
  if (!cached) cached = trainModel();
  return cached;
}

/** Forces the model to retrain and returns the refreshed model info. */
export function retrainModel(): ModelInfo {
  cached = trainModel();
  return getModelInfo();
}

// Thresholds are calibrated to the trained model's probability output.
export function bandForScore(score: number): RiskBand {
  if (score >= 0.45) return "High";
  if (score >= 0.12) return "Medium";
  return "Low";
}

/** Scores a student, with a per-feature explainability breakdown. */
export function scoreStudentDetailed(records: FeatureRecord[]): DetailedRisk {
  const { model } = getModel();
  const features = extractFeatures(records);
  const score = predictProba(model, features);
  const standardized = standardizeRow(features, model.means, model.stds);
  const contributions: RiskContribution[] = FEATURE_NAMES.map(
    (name, j) => ({
      feature: name,
      value: Math.round(features[j] * 100) / 100,
      impact: Math.round(model.weights[j] * standardized[j] * 1000) / 1000,
    }),
  ).sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact));

  return {
    score: Math.round(score * 1000) / 1000,
    band: bandForScore(score),
    contributions,
  };
}

/** Compact risk result used by the CRUD layer and seeding. */
export function computeStudentRisk(records: FeatureRecord[]): RiskResult {
  const { score, band } = scoreStudentDetailed(records);
  return { score, band };
}

export function getModelInfo(): ModelInfo {
  const trained = getModel();
  return {
    featureNames: [...FEATURE_NAMES],
    weights: trained.model.weights,
    bias: trained.model.bias,
    metrics: trained.metrics,
    trainingSamples: trained.trainingSamples,
    trainedAt: trained.trainedAt,
  };
}
