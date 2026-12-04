import { isMissingValue, parseNumericValue } from './dataProcessor';
import {
  analyzeMisclassifications,
  computeEvaluationMetrics,
  diagnoseFit,
  formatNumber,
  predictSingleWithPath,
} from './metrics';
import type {
  CVGridResult,
  DataRow,
  DecisionRule,
  FeatureImportance,
  SplitCriterion,
  TrainedModelResult,
  TreeHyperparameters,
  TreeNode,
  VariableType,
} from './types';

// Deterministic Seeded PRNG (Mulberry32)
function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleIndices(indices: number[], rng: () => number): number[] {
  const arr = [...indices];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function stratifiedTrainTestSplit(
  rows: DataRow[],
  targetCol: string,
  trainRatio: number,
  seed: number,
  stratified: boolean
): { trainIndices: number[]; testIndices: number[] } {
  const rng = createRng(seed);
  const validIndices: number[] = [];

  for (let i = 0; i < rows.length; i++) {
    if (!isMissingValue(rows[i][targetCol])) {
      validIndices.push(i);
    }
  }

  if (!stratified) {
    const shuffled = shuffleIndices(validIndices, rng);
    const splitAt = Math.max(1, Math.min(shuffled.length - 1, Math.round(shuffled.length * trainRatio)));
    return {
      trainIndices: shuffled.slice(0, splitAt),
      testIndices: shuffled.slice(splitAt),
    };
  }

  const byClass = new Map<string, number[]>();
  for (const idx of validIndices) {
    const label = String(rows[idx][targetCol]).trim();
    const list = byClass.get(label) ?? [];
    list.push(idx);
    byClass.set(label, list);
  }

  const trainIndices: number[] = [];
  const testIndices: number[] = [];

  for (const [, indices] of byClass.entries()) {
    const shuffled = shuffleIndices(indices, rng);
    if (shuffled.length === 1) {
      trainIndices.push(shuffled[0]);
      continue;
    }
    const splitAt = Math.max(1, Math.min(shuffled.length - 1, Math.round(shuffled.length * trainRatio)));
    trainIndices.push(...shuffled.slice(0, splitAt));
    testIndices.push(...shuffled.slice(splitAt));
  }

  return {
    trainIndices: shuffleIndices(trainIndices, rng),
    testIndices: shuffleIndices(testIndices, rng),
  };
}

// Leakage-safe imputation: fit median/mode strictly on training indices, then transform both train and test
function fitAndTransformImputation(
  rows: DataRow[],
  trainIndices: number[],
  testIndices: number[],
  featureColumns: string[],
  columnTypes: Record<string, VariableType>,
  targetCol: string
): {
  trainClean: Array<Record<string, string | number>>;
  testClean: Array<Record<string, string | number>>;
  trainY: string[];
  testY: string[];
  imputationSummary: Record<string, string | number>;
} {
  const imputationSummary: Record<string, string | number> = {};

  for (const col of featureColumns) {
    const type = columnTypes[col] ?? 'categorical';
    if (type === 'numeric') {
      const vals: number[] = [];
      for (const idx of trainIndices) {
        const n = parseNumericValue(rows[idx][col]);
        if (n !== null) vals.push(n);
      }
      vals.sort((a, b) => a - b);
      const median =
        vals.length > 0
          ? vals.length % 2 === 1
            ? vals[Math.floor(vals.length / 2)]
            : (vals[vals.length / 2 - 1] + vals[vals.length / 2]) / 2
          : 0;
      imputationSummary[col] = Number(median.toFixed(4));
    } else {
      const counts = new Map<string, number>();
      for (const idx of trainIndices) {
        const v = rows[idx][col];
        if (!isMissingValue(v)) {
          const s = String(v).trim();
          counts.set(s, (counts.get(s) ?? 0) + 1);
        }
      }
      let mode = 'Desconocido';
      let bestC = -1;
      for (const [k, c] of counts.entries()) {
        if (c > bestC) {
          bestC = c;
          mode = k;
        }
      }
      imputationSummary[col] = mode;
    }
  }

  const transformRows = (indices: number[]) => {
    const xOut: Array<Record<string, string | number>> = [];
    const yOut: string[] = [];
    for (const idx of indices) {
      const row = rows[idx];
      const clean: Record<string, string | number> = {};
      for (const col of featureColumns) {
        const type = columnTypes[col] ?? 'categorical';
        if (type === 'numeric') {
          const n = parseNumericValue(row[col]);
          clean[col] = n !== null ? n : (imputationSummary[col] as number);
        } else {
          const v = row[col];
          clean[col] = isMissingValue(v) ? String(imputationSummary[col]) : String(v).trim();
        }
      }
      xOut.push(clean);
      yOut.push(String(row[targetCol]).trim());
    }
    return { xOut, yOut };
  };

  const tr = transformRows(trainIndices);
  const te = transformRows(testIndices);

  return {
    trainClean: tr.xOut,
    testClean: te.xOut,
    trainY: tr.yOut,
    testY: te.yOut,
    imputationSummary,
  };
}

function calcImpurity(counts: number[], total: number, criterion: SplitCriterion): number {
  if (total === 0) return 0;
  if (criterion === 'gini') {
    let sumSq = 0;
    for (let i = 0; i < counts.length; i++) {
      const p = counts[i] / total;
      sumSq += p * p;
    }
    return 1 - sumSq;
  }
  // Entropy
  let ent = 0;
  for (let i = 0; i < counts.length; i++) {
    if (counts[i] > 0) {
      const p = counts[i] / total;
      ent -= p * Math.log2(p);
    }
  }
  return ent;
}

interface InternalRow {
  idx: number;
  yIdx: number;
}

function buildCartTree(
  X: Array<Record<string, string | number>>,
  yIdxArr: number[],
  labels: string[],
  featureColumns: string[],
  columnTypes: Record<string, VariableType>,
  params: Pick<TreeHyperparameters, 'criterion' | 'maxDepth' | 'minSamplesSplit' | 'minSamplesLeaf' | 'ccpAlpha'>
): TreeNode {
  const numClasses = labels.length;
  let nodeCounter = 0;

  function makeNode(rows: InternalRow[], depth: number): TreeNode {
    const id = `node_${nodeCounter++}`;
    const total = rows.length;
    const counts = new Array(numClasses).fill(0);
    for (const r of rows) counts[r.yIdx]++;

    const impurity = calcImpurity(counts, total, params.criterion);

    let bestClassIdx = 0;
    let bestClassCount = -1;
    for (let c = 0; c < numClasses; c++) {
      if (counts[c] > bestClassCount) {
        bestClassCount = counts[c];
        bestClassIdx = c;
      }
    }

    const classCounts: Record<string, number> = {};
    const classDistribution = labels.map((label, c) => {
      classCounts[label] = counts[c];
      return {
        label,
        count: counts[c],
        pct: total > 0 ? Number(((counts[c] / total) * 100).toFixed(1)) : 0,
      };
    });

    const predictedClass = labels[bestClassIdx];
    const confidence = total > 0 ? bestClassCount / total : 0;

    // Stopping criteria
    const isPure = bestClassCount === total;
    if (
      isPure ||
      depth >= params.maxDepth ||
      total < params.minSamplesSplit ||
      total < params.minSamplesLeaf * 2
    ) {
      return {
        id,
        depth,
        isLeaf: true,
        samples: total,
        impurity,
        impurityDecrease: 0,
        classCounts,
        classDistribution,
        predictedClass,
        confidence,
      };
    }

    // Find best split across all features
    let bestGain = 0;
    let bestFeature: string | null = null;
    let bestFeatureType: VariableType = 'numeric';
    let bestOperator: '<=' | 'in' = '<=';
    let bestThreshold: number | string[] = 0;
    let bestLeftRows: InternalRow[] = [];
    let bestRightRows: InternalRow[] = [];

    for (const feature of featureColumns) {
      const fType = columnTypes[feature] ?? 'categorical';

      if (fType === 'numeric') {
        // Sort rows by numeric value of feature
        const sorted = [...rows].sort((a, b) => (X[a.idx][feature] as number) - (X[b.idx][feature] as number));
        const leftCounts = new Array(numClasses).fill(0);
        const rightCounts = [...counts];
        let leftN = 0;
        let rightN = total;

        for (let i = 0; i < sorted.length - 1; i++) {
          const row = sorted[i];
          const nextRow = sorted[i + 1];
          const val = X[row.idx][feature] as number;
          const nextVal = X[nextRow.idx][feature] as number;

          leftCounts[row.yIdx]++;
          rightCounts[row.yIdx]--;
          leftN++;
          rightN--;

          if (val === nextVal) continue;
          if (leftN < params.minSamplesLeaf || rightN < params.minSamplesLeaf) continue;

          const impLeft = calcImpurity(leftCounts, leftN, params.criterion);
          const impRight = calcImpurity(rightCounts, rightN, params.criterion);
          const weightedImp = (leftN / total) * impLeft + (rightN / total) * impRight;
          const gain = impurity - weightedImp;

          if (gain > bestGain + 1e-9) {
            bestGain = gain;
            bestFeature = feature;
            bestFeatureType = fType;
            bestOperator = '<=';
            bestThreshold = (val + nextVal) / 2;
            bestLeftRows = sorted.slice(0, i + 1);
            bestRightRows = sorted.slice(i + 1);
          }
        }
      } else {
        // Categorical / Factor split: group by category
        const catMap = new Map<string, InternalRow[]>();
        for (const r of rows) {
          const cat = String(X[r.idx][feature]);
          const list = catMap.get(cat) ?? [];
          list.push(r);
          catMap.set(cat, list);
        }

        const categories = Array.from(catMap.keys());
        if (categories.length <= 1) continue;

        // For binary target, sorting categories by positive class rate guarantees optimal 1-vs-rest subset split in O(K log K)
        // For multiclass or general case, test each single category vs rest AND cumulative sorted subsets by dominant class
        const evalSubset = (leftCats: Set<string>) => {
          const leftRows: InternalRow[] = [];
          const rightRows: InternalRow[] = [];
          const leftC = new Array(numClasses).fill(0);
          const rightC = new Array(numClasses).fill(0);

          for (const [cat, cRows] of catMap.entries()) {
            if (leftCats.has(cat)) {
              for (const r of cRows) {
                leftRows.push(r);
                leftC[r.yIdx]++;
              }
            } else {
              for (const r of cRows) {
                rightRows.push(r);
                rightC[r.yIdx]++;
              }
            }
          }

          if (leftRows.length < params.minSamplesLeaf || rightRows.length < params.minSamplesLeaf) return;

          const impLeft = calcImpurity(leftC, leftRows.length, params.criterion);
          const impRight = calcImpurity(rightC, rightRows.length, params.criterion);
          const gain =
            impurity - ((leftRows.length / total) * impLeft + (rightRows.length / total) * impRight);

          if (gain > bestGain + 1e-9) {
            bestGain = gain;
            bestFeature = feature;
            bestFeatureType = fType;
            bestOperator = 'in';
            bestThreshold = Array.from(leftCats);
            bestLeftRows = leftRows;
            bestRightRows = rightRows;
          }
        };

        // 1-vs-rest splits
        for (const cat of categories) {
          evalSubset(new Set([cat]));
        }

        // Ordered subset splits (if categories > 2 and <= 15)
        if (categories.length > 2 && categories.length <= 15) {
          const ordered = [...categories].sort((a, b) => {
            const aRows = catMap.get(a)!;
            const bRows = catMap.get(b)!;
            const aRate = aRows.filter((r) => r.yIdx === 1 % numClasses).length / aRows.length;
            const bRate = bRows.filter((r) => r.yIdx === 1 % numClasses).length / bRows.length;
            return aRate - bRate;
          });
          const running = new Set<string>();
          for (let i = 0; i < ordered.length - 1; i++) {
            running.add(ordered[i]);
            evalSubset(new Set(running));
          }
        }
      }
    }

    // Minimal impurity decrease / pre-pruning check
    if (!bestFeature || bestGain <= 1e-7) {
      return {
        id,
        depth,
        isLeaf: true,
        samples: total,
        impurity,
        impurityDecrease: 0,
        classCounts,
        classDistribution,
        predictedClass,
        confidence,
      };
    }

    const leftChild = makeNode(bestLeftRows, depth + 1);
    const rightChild = makeNode(bestRightRows, depth + 1);

    const isNumericSplit = bestOperator === '<=' && typeof bestThreshold === 'number';
    const catList = Array.isArray(bestThreshold) ? bestThreshold : [];

    const splitLabel = isNumericSplit
      ? `${bestFeature} ≤ ${formatNumber(bestThreshold as number)}`
      : `${bestFeature} en {${catList.slice(0, 2).join(', ')}${catList.length > 2 ? '…' : ''}}`;

    const trueBranchLabel = isNumericSplit
      ? `≤ ${formatNumber(bestThreshold as number)}`
      : `∈ {${catList.slice(0, 2).join(', ')}}`;

    const falseBranchLabel = isNumericSplit
      ? `> ${formatNumber(bestThreshold as number)}`
      : `Otro`;

    return {
      id,
      depth,
      isLeaf: false,
      feature: bestFeature,
      featureType: bestFeatureType,
      operator: bestOperator,
      threshold: bestThreshold,
      splitLabel,
      trueBranchLabel,
      falseBranchLabel,
      samples: total,
      impurity,
      impurityDecrease: bestGain,
      classCounts,
      classDistribution,
      predictedClass,
      confidence,
      left: leftChild,
      right: rightChild,
    };
  }

  const allRows: InternalRow[] = yIdxArr.map((yIdx, idx) => ({ idx, yIdx }));
  const root = makeNode(allRows, 0);

  if (params.ccpAlpha > 0) {
    return pruneTreeCostComplexity(root, root.samples, params.ccpAlpha);
  }
  return root;
}

// Minimal Cost-Complexity Post-Pruning: collapses subtrees where alpha_eff <= ccpAlpha
function pruneTreeCostComplexity(node: TreeNode, totalSamples: number, ccpAlpha: number): TreeNode {
  if (node.isLeaf || !node.left || !node.right) return node;

  const prunedLeft = pruneTreeCostComplexity(node.left, totalSamples, ccpAlpha);
  const prunedRight = pruneTreeCostComplexity(node.right, totalSamples, ccpAlpha);

  const subtreeStats = (n: TreeNode): { leaves: number; weightedImpurity: number } => {
    if (n.isLeaf || !n.left || !n.right) {
      return {
        leaves: 1,
        weightedImpurity: (n.samples / totalSamples) * n.impurity,
      };
    }
    const l = subtreeStats(n.left);
    const r = subtreeStats(n.right);
    return {
      leaves: l.leaves + r.leaves,
      weightedImpurity: l.weightedImpurity + r.weightedImpurity,
    };
  };

  const currentWithChildren: TreeNode = { ...node, left: prunedLeft, right: prunedRight };
  const stats = subtreeStats(currentWithChildren);
  const nodeRisk = (node.samples / totalSamples) * node.impurity;
  const effectiveAlpha =
    stats.leaves > 1 ? (nodeRisk - stats.weightedImpurity) / (stats.leaves - 1) : Infinity;

  if (effectiveAlpha <= ccpAlpha) {
    return {
      id: node.id,
      depth: node.depth,
      isLeaf: true,
      samples: node.samples,
      impurity: node.impurity,
      impurityDecrease: 0,
      classCounts: node.classCounts,
      classDistribution: node.classDistribution,
      predictedClass: node.predictedClass,
      confidence: node.confidence,
    };
  }

  return currentWithChildren;
}

function collectTreeStats(
  root: TreeNode,
  featureColumns: string[]
): {
  nodeCount: number;
  leafCount: number;
  actualMaxDepth: number;
  featureImportances: FeatureImportance[];
} {
  let nodeCount = 0;
  let leafCount = 0;
  let actualMaxDepth = 0;
  const rawImp = new Map<string, number>();
  const splitCounts = new Map<string, number>();
  for (const f of featureColumns) {
    rawImp.set(f, 0);
    splitCounts.set(f, 0);
  }

  function walk(n: TreeNode) {
    nodeCount++;
    if (n.depth > actualMaxDepth) actualMaxDepth = n.depth;
    if (n.isLeaf) {
      leafCount++;
      return;
    }
    if (n.feature) {
      const prev = rawImp.get(n.feature) ?? 0;
      rawImp.set(n.feature, prev + (n.samples / root.samples) * n.impurityDecrease);
      splitCounts.set(n.feature, (splitCounts.get(n.feature) ?? 0) + 1);
    }
    if (n.left) walk(n.left);
    if (n.right) walk(n.right);
  }

  walk(root);

  const totalImp = Array.from(rawImp.values()).reduce((a, b) => a + b, 0);
  const featureImportances: FeatureImportance[] = featureColumns
    .map((f) => {
      const imp = totalImp > 0 ? (rawImp.get(f) ?? 0) / totalImp : 0;
      return {
        feature: f,
        importance: imp,
        importancePct: Number((imp * 100).toFixed(1)),
        splitsCount: splitCounts.get(f) ?? 0,
      };
    })
    .sort((a, b) => b.importance - a.importance);

  return { nodeCount, leafCount, actualMaxDepth, featureImportances };
}

export function extractDecisionRules(root: TreeNode, totalTrainSamples: number): DecisionRule[] {
  const rules: DecisionRule[] = [];
  let idx = 1;

  function dfs(node: TreeNode, conditions: string[]) {
    if (node.isLeaf || !node.left || !node.right) {
      const supportPct = totalTrainSamples > 0 ? (node.samples / totalTrainSamples) * 100 : 0;
      const condText =
        conditions.length > 0 ? conditions.join(' Y ') : 'Todos los registros (nodo raíz)';
      const confPct = (node.confidence * 100).toFixed(1);
      const naturalLanguage = `Cuando ${condText}, el modelo clasifica el registro como "${node.predictedClass}" con una pureza/confianza del ${confPct}% (${node.samples} registros, ${supportPct.toFixed(1)}% de la muestra de entrenamiento).`;

      rules.push({
        id: `R${idx}`,
        leafId: node.id,
        conditions,
        predictedClass: node.predictedClass,
        samples: node.samples,
        supportPct: Number(supportPct.toFixed(1)),
        confidence: node.confidence,
        classDistribution: node.classDistribution,
        naturalLanguage,
        profileName: `Perfil ${idx} · ${node.predictedClass}`,
      });
      idx++;
      return;
    }

    if (node.operator === '<=' && typeof node.threshold === 'number') {
      dfs(node.left, [...conditions, `${node.feature} ≤ ${formatNumber(node.threshold)}`]);
      dfs(node.right, [...conditions, `${node.feature} > ${formatNumber(node.threshold)}`]);
    } else if (node.operator === 'in' && Array.isArray(node.threshold)) {
      const listStr = node.threshold.join(', ');
      dfs(node.left, [...conditions, `${node.feature} ∈ {${listStr}}`]);
      dfs(node.right, [...conditions, `${node.feature} ∉ {${listStr}}`]);
    }
  }

  dfs(root, []);
  return rules.sort((a, b) => b.samples - a.samples);
}

export function trainDecisionTreeModel(options: {
  name: string;
  rows: DataRow[];
  targetColumn: string;
  featureColumns: string[];
  columnTypes: Record<string, VariableType>;
  hyperparameters: TreeHyperparameters;
  isOptimizedCV?: boolean;
  cvResults?: CVGridResult[];
}): TrainedModelResult {
  const { name, rows, targetColumn, featureColumns, columnTypes, hyperparameters } = options;

  const { trainIndices, testIndices } = stratifiedTrainTestSplit(
    rows,
    targetColumn,
    hyperparameters.trainRatio,
    hyperparameters.randomSeed,
    hyperparameters.stratified
  );

  const { trainClean, testClean, trainY, testY, imputationSummary } = fitAndTransformImputation(
    rows,
    trainIndices,
    testIndices,
    featureColumns,
    columnTypes,
    targetColumn
  );

  const labelSet = new Set<string>([...trainY, ...testY]);
  const classLabels = Array.from(labelSet).sort();
  const labelToIdx = new Map<string, number>();
  classLabels.forEach((l, i) => labelToIdx.set(l, i));

  const trainYIdx = trainY.map((y) => labelToIdx.get(y)!);

  const tree = buildCartTree(
    trainClean,
    trainYIdx,
    classLabels,
    featureColumns,
    columnTypes,
    hyperparameters
  );

  const trainPreds = trainClean.map((r) => predictSingleWithPath(tree, r));
  const testPreds = testClean.map((r) => predictSingleWithPath(tree, r));

  const trainMetrics = computeEvaluationMetrics(
    trainY,
    trainPreds.map((p) => p.predictedClass),
    classLabels
  );
  const testMetrics = computeEvaluationMetrics(
    testY,
    testPreds.map((p) => p.predictedClass),
    classLabels
  );

  const fitDiagnostic = diagnoseFit(trainMetrics, testMetrics, classLabels.length);
  const { pairs: misclassificationPairs, samples: misclassifiedSamples } = analyzeMisclassifications(
    classLabels,
    testMetrics.confusionMatrix,
    testClean,
    testY,
    testPreds
  );

  const { nodeCount, leafCount, actualMaxDepth, featureImportances } = collectTreeStats(
    tree,
    featureColumns
  );
  const rules = extractDecisionRules(tree, trainClean.length);

  return {
    id: `model_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    createdAt: new Date().toISOString(),
    isOptimizedCV: Boolean(options.isOptimizedCV),
    targetColumn,
    featureColumns,
    problemType: classLabels.length <= 2 ? 'binary' : 'multiclass',
    classLabels,
    hyperparameters,
    trainCount: trainClean.length,
    testCount: testClean.length,
    tree,
    nodeCount,
    leafCount,
    actualMaxDepth,
    featureImportances,
    rules,
    trainMetrics,
    testMetrics,
    fitDiagnostic,
    misclassificationPairs,
    misclassifiedSamples,
    imputationSummary,
    cvResults: options.cvResults,
  };
}

// Stratified K-Fold Cross-Validation Grid Search strictly inside the Training split (zero test leakage)
export function optimizeDecisionTreeCV(options: {
  rows: DataRow[];
  targetColumn: string;
  featureColumns: string[];
  columnTypes: Record<string, VariableType>;
  baseHyperparameters: TreeHyperparameters;
  folds?: number;
}): {
  bestModel: TrainedModelResult;
  cvResults: CVGridResult[];
} {
  const { rows, targetColumn, featureColumns, columnTypes, baseHyperparameters, folds = 5 } = options;

  // First separate train & test so CV NEVER touches test set
  const { trainIndices } = stratifiedTrainTestSplit(
    rows,
    targetColumn,
    baseHyperparameters.trainRatio,
    baseHyperparameters.randomSeed,
    baseHyperparameters.stratified
  );

  const trainRows = trainIndices.map((idx) => rows[idx]);

  // Build stratified k-fold assignments on trainRows
  const rng = createRng(baseHyperparameters.randomSeed + 101);
  const byClass = new Map<string, number[]>();
  for (let i = 0; i < trainRows.length; i++) {
    const lbl = String(trainRows[i][targetColumn]).trim();
    const list = byClass.get(lbl) ?? [];
    list.push(i);
    byClass.set(lbl, list);
  }

  const effectiveFolds = Math.max(
    2,
    Math.min(folds, Math.min(...Array.from(byClass.values()).map((v) => v.length), trainRows.length))
  );

  const foldBuckets: number[][] = Array.from({ length: effectiveFolds }, () => []);
  for (const [, indices] of byClass.entries()) {
    const shuffled = shuffleIndices(indices, rng);
    shuffled.forEach((rowIdx, pos) => {
      foldBuckets[pos % effectiveFolds].push(rowIdx);
    });
  }

  const criteria: SplitCriterion[] = ['gini', 'entropy'];
  const maxDepths = [3, 4, 5, 6];
  const minLeaves = [
    Math.max(2, Math.round(trainRows.length * 0.01)),
    Math.max(5, Math.round(trainRows.length * 0.025)),
    Math.max(10, Math.round(trainRows.length * 0.05)),
  ];
  const alphas = [0, 0.005, 0.015];

  const uniqueMinLeaves = Array.from(new Set(minLeaves));
  const cvResults: CVGridResult[] = [];

  for (const criterion of criteria) {
    for (const maxDepth of maxDepths) {
      for (const minSamplesLeaf of uniqueMinLeaves) {
        for (const ccpAlpha of alphas) {
          const minSamplesSplit = Math.max(minSamplesLeaf * 2, 2);
          const foldBalAccs: number[] = [];
          const foldAccs: number[] = [];
          const foldF1s: number[] = [];
          const foldLeaves: number[] = [];

          for (let f = 0; f < effectiveFolds; f++) {
            const valIdx = foldBuckets[f];
            const trIdx: number[] = [];
            for (let k = 0; k < effectiveFolds; k++) {
              if (k !== f) trIdx.push(...foldBuckets[k]);
            }

            const { trainClean, testClean, trainY, testY } = fitAndTransformImputation(
              trainRows,
              trIdx,
              valIdx,
              featureColumns,
              columnTypes,
              targetColumn
            );

            const labels = Array.from(new Set([...trainY, ...testY])).sort();
            const labelToIdx = new Map<string, number>();
            labels.forEach((l, i) => labelToIdx.set(l, i));

            const tree = buildCartTree(
              trainClean,
              trainY.map((y) => labelToIdx.get(y)!),
              labels,
              featureColumns,
              columnTypes,
              { criterion, maxDepth, minSamplesSplit, minSamplesLeaf, ccpAlpha }
            );

            const preds = testClean.map((r) => predictSingleWithPath(tree, r).predictedClass);
            const m = computeEvaluationMetrics(testY, preds, labels);
            const stats = collectTreeStats(tree, featureColumns);

            foldBalAccs.push(m.balancedAccuracy);
            foldAccs.push(m.accuracy);
            foldF1s.push(m.f1Macro);
            foldLeaves.push(stats.leafCount);
          }

          const mean = (arr: number[]) => arr.reduce((a, b) => a + b, 0) / arr.length;
          const meanBal = mean(foldBalAccs);
          const stdBal = Math.sqrt(
            foldBalAccs.reduce((s, v) => s + (v - meanBal) ** 2, 0) / foldBalAccs.length
          );

          cvResults.push({
            criterion,
            maxDepth,
            minSamplesSplit,
            minSamplesLeaf,
            ccpAlpha,
            cvMeanBalancedAccuracy: meanBal,
            cvStdBalancedAccuracy: stdBal,
            cvMeanAccuracy: mean(foldAccs),
            cvMeanF1Macro: mean(foldF1s),
            avgLeaves: Number(mean(foldLeaves).toFixed(1)),
          });
        }
      }
    }
  }

  // Sort by highest CV Balanced Accuracy, breaking ties by lower complexity (fewer leaves)
  cvResults.sort((a, b) => {
    const diff = b.cvMeanBalancedAccuracy - a.cvMeanBalancedAccuracy;
    if (Math.abs(diff) > 0.005) return diff;
    return a.avgLeaves - b.avgLeaves;
  });

  const best = cvResults[0];
  const bestHyperparameters: TreeHyperparameters = {
    ...baseHyperparameters,
    criterion: best.criterion,
    maxDepth: best.maxDepth,
    minSamplesSplit: best.minSamplesSplit,
    minSamplesLeaf: best.minSamplesLeaf,
    ccpAlpha: best.ccpAlpha,
  };

  const bestModel = trainDecisionTreeModel({
    name: `Modelo Optimizado CV (${best.criterion.toUpperCase()} · Prof. ${best.maxDepth})`,
    rows,
    targetColumn,
    featureColumns,
    columnTypes,
    hyperparameters: bestHyperparameters,
    isOptimizedCV: true,
    cvResults: cvResults.slice(0, 12),
  });

  return { bestModel, cvResults };
}
