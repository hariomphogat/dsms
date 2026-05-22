// A from-scratch logistic regression classifier: batch gradient descent
// with L2 regularization and z-score feature standardization. Pure
// TypeScript, no dependencies — this is the project's own ML implementation.

export type LogisticModel = {
  weights: number[];
  bias: number;
  means: number[];
  stds: number[];
};

export type Metrics = {
  accuracy: number;
  precision: number;
  recall: number;
  f1: number;
};

export function sigmoid(z: number): number {
  if (z < -30) return 0;
  if (z > 30) return 1;
  return 1 / (1 + Math.exp(-z));
}

function dot(a: number[], b: number[]): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
}

function columnStats(X: number[][]): { means: number[]; stds: number[] } {
  const dim = X[0].length;
  const means = new Array(dim).fill(0);
  const stds = new Array(dim).fill(0);
  for (const row of X) for (let j = 0; j < dim; j++) means[j] += row[j];
  for (let j = 0; j < dim; j++) means[j] /= X.length;
  for (const row of X)
    for (let j = 0; j < dim; j++) stds[j] += (row[j] - means[j]) ** 2;
  for (let j = 0; j < dim; j++) {
    stds[j] = Math.sqrt(stds[j] / X.length) || 1;
  }
  return { means, stds };
}

/** Applies z-score standardization to a single feature vector. */
export function standardizeRow(
  x: number[],
  means: number[],
  stds: number[],
): number[] {
  return x.map((v, j) => (v - means[j]) / (stds[j] || 1));
}

/** Trains a logistic regression classifier via batch gradient descent. */
export function trainLogisticRegression(
  X: number[][],
  y: number[],
  options: { learningRate?: number; epochs?: number; l2?: number } = {},
): LogisticModel {
  const { learningRate = 0.3, epochs = 1500, l2 = 0.002 } = options;
  const n = X.length;
  const dim = X[0].length;
  const { means, stds } = columnStats(X);
  const Xs = X.map((row) => standardizeRow(row, means, stds));

  const weights = new Array(dim).fill(0);
  let bias = 0;

  for (let epoch = 0; epoch < epochs; epoch++) {
    const gradW = new Array(dim).fill(0);
    let gradB = 0;
    for (let i = 0; i < n; i++) {
      const pred = sigmoid(dot(weights, Xs[i]) + bias);
      const error = pred - y[i];
      for (let j = 0; j < dim; j++) gradW[j] += error * Xs[i][j];
      gradB += error;
    }
    for (let j = 0; j < dim; j++) {
      weights[j] -= learningRate * (gradW[j] / n + l2 * weights[j]);
    }
    bias -= learningRate * (gradB / n);
  }

  return { weights, bias, means, stds };
}

/** Predicts the probability of the positive class for one sample. */
export function predictProba(model: LogisticModel, x: number[]): number {
  const xs = standardizeRow(x, model.means, model.stds);
  return sigmoid(dot(model.weights, xs) + model.bias);
}

/** Evaluates accuracy, precision, recall and F1 on a labelled test set. */
export function evaluate(
  model: LogisticModel,
  X: number[][],
  y: number[],
  threshold = 0.5,
): Metrics {
  let tp = 0;
  let fp = 0;
  let tn = 0;
  let fn = 0;
  for (let i = 0; i < X.length; i++) {
    const pred = predictProba(model, X[i]) >= threshold ? 1 : 0;
    if (pred === 1 && y[i] === 1) tp++;
    else if (pred === 1 && y[i] === 0) fp++;
    else if (pred === 0 && y[i] === 0) tn++;
    else fn++;
  }
  const accuracy = X.length === 0 ? 0 : (tp + tn) / X.length;
  const precision = tp + fp === 0 ? 0 : tp / (tp + fp);
  const recall = tp + fn === 0 ? 0 : tp / (tp + fn);
  const f1 =
    precision + recall === 0
      ? 0
      : (2 * precision * recall) / (precision + recall);
  return {
    accuracy: round3(accuracy),
    precision: round3(precision),
    recall: round3(recall),
    f1: round3(f1),
  };
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}
