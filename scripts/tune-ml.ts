// Offline hyperparameter tuning for the risk model. Run: npx tsx scripts/tune-ml.ts
import { generateTrainingSet } from "../src/lib/ml/risk-model";
import {
  trainLogisticRegression,
  evaluate,
  predictProba,
} from "../src/lib/ml/logistic-regression";

const { X, y } = generateTrainingSet(600, 20260522);
const split = Math.floor(X.length * 0.8);
const Xtr = X.slice(0, split);
const ytr = y.slice(0, split);
const Xte = X.slice(split);
const yte = y.slice(split);

const positives = y.filter((v) => v === 1).length;
console.log(
  `Samples: ${X.length}, positive labels: ${positives} (${((positives / X.length) * 100).toFixed(1)}%)`,
);

// Representative seed-tier profiles: [avgAtt, minAtt, avgAsg, avgPrj, trend, lowSem]
const profiles: Record<string, number[]> = {
  strong: [94, 90, 90, 92, 1.5, 0],
  medium: [70, 67, 60, 62, 1, 0],
  weak1sem: [52, 52, 45, 43, 0, 1],
  weak3sem: [46, 42, 39, 37, -5, 3],
};

console.log("\nL2     acc    strong  medium  weak1   weak3");
for (const l2 of [0.02, 0.05, 0.08, 0.12, 0.2, 0.35]) {
  const m = trainLogisticRegression(Xtr, ytr, {
    learningRate: 0.3,
    epochs: 1200,
    l2,
  });
  const acc = evaluate(m, Xte, yte).accuracy;
  const f = (x: number[]) => predictProba(m, x).toFixed(3);
  console.log(
    `${l2.toString().padEnd(6)} ${acc.toFixed(3)}  ${f(profiles.strong)}   ${f(profiles.medium)}   ${f(profiles.weak1sem)}   ${f(profiles.weak3sem)}`,
  );
}
