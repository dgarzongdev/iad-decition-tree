import type { DataRow, VariableType } from './types';

export interface SyntheticVariableSpec {
  name: string;
  label: string;
  type: VariableType;
  description: string;
  min?: number;
  max?: number;
  mean?: number;
  std?: number;
  decimals?: number;
  categories?: Array<{ value: string; weight: number }>;
}

export interface SyntheticRuleEffect {
  feature: string;
  operator: '<=' | '>=' | '==' | 'in';
  thresholdNumber?: number;
  thresholdValues?: string[];
  targetClass: string;
  weightDelta: number;
}

export interface SyntheticBlueprint {
  datasetTitle: string;
  scenarioSummary: string;
  targetVariable: {
    name: string;
    label: string;
    type: VariableType;
    problemType: 'binary' | 'multiclass';
    classes: Array<{ name: string; baseWeight: number; description: string }>;
  };
  features: SyntheticVariableSpec[];
  effects: SyntheticRuleEffect[];
}

function createSeededRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sampleNormal(rng: () => number, mean: number, std: number): number {
  const u1 = Math.max(1e-7, rng());
  const u2 = rng();
  const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  return mean + z * std;
}

function pickWeightedCategory(
  rng: () => number,
  categories: Array<{ value: string; weight: number }>
): string {
  if (!categories || categories.length === 0) return 'Estándar';
  const total = categories.reduce((s, c) => s + Math.max(0.01, c.weight), 0);
  let r = rng() * total;
  for (const c of categories) {
    r -= Math.max(0.01, c.weight);
    if (r <= 0) return c.value;
  }
  return categories[categories.length - 1].value;
}

export function generateSyntheticDataset(
  blueprint: SyntheticBlueprint,
  rowCount: number,
  seed: number = 42,
  missingRate: number = 0.02,
  noiseLevel: number = 0.85
): {
  rows: DataRow[];
  columns: string[];
  typeOverrides: Record<string, VariableType>;
} {
  const rng = createSeededRng(seed);
  const clampedCount = Math.max(40, Math.min(5000, Math.round(rowCount)));
  const rows: DataRow[] = [];

  const featureNames = blueprint.features.map((f) => f.name);
  const targetName = blueprint.targetVariable.name;
  const columns = [...featureNames, targetName];

  const typeOverrides: Record<string, VariableType> = {};
  for (const f of blueprint.features) {
    typeOverrides[f.name] = f.type;
  }
  typeOverrides[targetName] = blueprint.targetVariable.type;

  const classes = blueprint.targetVariable.classes;

  for (let i = 0; i < clampedCount; i++) {
    const row: DataRow = {};

    // Generate feature values
    for (const f of blueprint.features) {
      if (f.type === 'numeric') {
        const min = f.min ?? 0;
        const max = f.max ?? 100;
        const mean = f.mean ?? (min + max) / 2;
        const std = f.std ?? Math.max(1, (max - min) / 5);
        const raw = sampleNormal(rng, mean, std);
        const clamped = Math.max(min, Math.min(max, raw));
        const decimals = f.decimals ?? (max - min > 20 ? 0 : 2);
        row[f.name] = Number(clamped.toFixed(decimals));
      } else {
        row[f.name] = pickWeightedCategory(rng, f.categories ?? [{ value: 'A', weight: 1 }]);
      }
    }

    // Compute class logits from base weights + pre-established business rule effects + controlled noise
    const scores = new Map<string, number>();
    for (const cls of classes) {
      scores.set(cls.name, Math.log(Math.max(0.05, cls.baseWeight)));
    }

    for (const eff of blueprint.effects) {
      const val = row[eff.feature];
      if (val === null || val === undefined) continue;
      let triggered = false;
      if (eff.operator === '<=' && typeof val === 'number' && eff.thresholdNumber !== undefined) {
        triggered = val <= eff.thresholdNumber;
      } else if (eff.operator === '>=' && typeof val === 'number' && eff.thresholdNumber !== undefined) {
        triggered = val >= eff.thresholdNumber;
      } else if (eff.operator === '==' && eff.thresholdValues && eff.thresholdValues.length > 0) {
        triggered = String(val) === eff.thresholdValues[0];
      } else if (eff.operator === 'in' && eff.thresholdValues && eff.thresholdValues.length > 0) {
        triggered = eff.thresholdValues.includes(String(val));
      }

      if (triggered && scores.has(eff.targetClass)) {
        scores.set(eff.targetClass, (scores.get(eff.targetClass) ?? 0) + eff.weightDelta);
      }
    }

    const expScores: Array<{ name: string; p: number }> = [];
    let maxScore = -Infinity;
    for (const cls of classes) {
      const s = (scores.get(cls.name) ?? 0) + (rng() - 0.5) * noiseLevel;
      if (s > maxScore) maxScore = s;
      expScores.push({ name: cls.name, p: s });
    }

    let sumExp = 0;
    for (const item of expScores) {
      item.p = Math.exp(item.p - maxScore);
      sumExp += item.p;
    }

    let r = rng() * sumExp;
    let chosenClass = classes[0]?.name ?? 'Clase_1';
    for (const item of expScores) {
      r -= item.p;
      if (r <= 0) {
        chosenClass = item.name;
        break;
      }
    }

    // Optional realistic missingness only on features (never target)
    for (const f of blueprint.features) {
      if (missingRate > 0 && rng() < missingRate) {
        row[f.name] = null;
      }
    }

    row[targetName] = chosenClass;
    rows.push(row);
  }

  return { rows, columns, typeOverrides };
}
