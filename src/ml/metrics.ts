import type {
  EvaluationMetrics,
  FitDiagnostic,
  MisclassificationPair,
  MisclassifiedSample,
  PerClassMetrics,
  TreeNode,
} from './types';

export function computeEvaluationMetrics(
  yTrue: string[],
  yPred: string[],
  labels: string[]
): EvaluationMetrics {
  const k = labels.length;
  const labelToIdx = new Map<string, number>();
  labels.forEach((l, i) => labelToIdx.set(l, i));

  const matrix: number[][] = Array.from({ length: k }, () => new Array(k).fill(0));
  let totalCorrect = 0;

  for (let i = 0; i < yTrue.length; i++) {
    const r = labelToIdx.get(yTrue[i]);
    const c = labelToIdx.get(yPred[i]);
    if (r !== undefined && c !== undefined) {
      matrix[r][c]++;
      if (r === c) totalCorrect++;
    }
  }

  const total = yTrue.length;
  const accuracy = total > 0 ? totalCorrect / total : 0;

  const perClass: PerClassMetrics[] = labels.map((label, idx) => {
    const tp = matrix[idx][idx];
    let fp = 0;
    let fn = 0;
    for (let r = 0; r < k; r++) {
      if (r !== idx) fp += matrix[r][idx];
    }
    for (let c = 0; c < k; c++) {
      if (c !== idx) fn += matrix[idx][c];
    }
    const tn = total - tp - fp - fn;
    const support = tp + fn;

    const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
    const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
    const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
    const specificity = tn + fp > 0 ? tn / (tn + fp) : 0;

    return {
      label,
      support,
      tp,
      fp,
      fn,
      tn,
      precision,
      recall,
      f1,
      specificity,
    };
  });

  const activeClasses = perClass.filter((c) => c.support > 0);
  const denom = activeClasses.length > 0 ? activeClasses.length : 1;

  const precisionMacro = activeClasses.reduce((s, c) => s + c.precision, 0) / denom;
  const recallMacro = activeClasses.reduce((s, c) => s + c.recall, 0) / denom;
  const f1Macro = activeClasses.reduce((s, c) => s + c.f1, 0) / denom;
  const specificityMacro = activeClasses.reduce((s, c) => s + c.specificity, 0) / denom;
  const balancedAccuracy = recallMacro; // Balanced accuracy = macro-averaged recall

  return {
    labels,
    confusionMatrix: matrix,
    accuracy,
    balancedAccuracy,
    precisionMacro,
    recallMacro,
    f1Macro,
    specificityMacro,
    perClass,
  };
}

export function diagnoseFit(
  trainMetrics: EvaluationMetrics,
  testMetrics: EvaluationMetrics,
  numClasses: number
): FitDiagnostic {
  const trainAcc = trainMetrics.accuracy;
  const testAcc = testMetrics.accuracy;
  const trainBal = trainMetrics.balancedAccuracy;
  const testBal = testMetrics.balancedAccuracy;
  const gap = trainAcc - testAcc;
  const randomBaseline = 1 / Math.max(2, numClasses);

  if (gap > 0.1) {
    return {
      status: 'overfitting',
      label: 'Posible sobreajuste (Overfitting)',
      trainAccuracy: trainAcc,
      testAccuracy: testAcc,
      trainBalancedAccuracy: trainBal,
      testBalancedAccuracy: testBal,
      gap,
      explanation: `El modelo memoriza patrones del conjunto de entrenamiento (${(trainAcc * 100).toFixed(1)}%) pero pierde capacidad de generalización en prueba (${(testAcc * 100).toFixed(1)}%), con una brecha de ${(gap * 100).toFixed(1)} puntos porcentuales.`,
      recommendation:
        'Reduce la profundidad máxima, aumenta el mínimo de registros por hoja o aplica poda (ccpAlpha) mediante validación cruzada.',
    };
  }

  if (trainAcc < Math.max(0.62, randomBaseline + 0.14) && testAcc < Math.max(0.62, randomBaseline + 0.14)) {
    return {
      status: 'underfitting',
      label: 'Posible subajuste (Underfitting)',
      trainAccuracy: trainAcc,
      testAccuracy: testAcc,
      trainBalancedAccuracy: trainBal,
      testBalancedAccuracy: testBal,
      gap,
      explanation: `Tanto entrenamiento (${(trainAcc * 100).toFixed(1)}%) como prueba (${(testAcc * 100).toFixed(1)}%) muestran desempeño limitado frente a la línea base aleatoria (${(randomBaseline * 100).toFixed(1)}%).`,
      recommendation:
        'Incrementa la profundidad máxima, reduce minSamplesLeaf o verifica si faltan variables predictivas relevantes en el dataset.',
    };
  }

  return {
    status: 'optimal',
    label: 'Ajuste equilibrado (Buena generalización)',
    trainAccuracy: trainAcc,
    testAccuracy: testAcc,
    trainBalancedAccuracy: trainBal,
    testBalancedAccuracy: testBal,
    gap,
    explanation: `El desempeño en entrenamiento (${(trainAcc * 100).toFixed(1)}%) y prueba (${(testAcc * 100).toFixed(1)}%) es consistente (brecha de ${(gap * 100).toFixed(1)} pts), indicando generalización estable sin memorización excesiva.`,
    recommendation:
      'El árbol mantiene un equilibrio adecuado entre complejidad interpretativa y precisión fuera de muestra.',
  };
}

export function analyzeMisclassifications(
  labels: string[],
  confusionMatrix: number[][],
  testRows: Array<Record<string, string | number>>,
  yTrue: string[],
  predictions: Array<{ predictedClass: string; confidence: number; path: string[] }>
): {
  pairs: MisclassificationPair[];
  samples: MisclassifiedSample[];
} {
  let totalErrors = 0;
  const rawPairs: Array<{ actual: string; predicted: string; count: number }> = [];

  for (let r = 0; r < labels.length; r++) {
    for (let c = 0; c < labels.length; c++) {
      if (r !== c && confusionMatrix[r][c] > 0) {
        totalErrors += confusionMatrix[r][c];
        rawPairs.push({
          actual: labels[r],
          predicted: labels[c],
          count: confusionMatrix[r][c],
        });
      }
    }
  }

  rawPairs.sort((a, b) => b.count - a.count);
  const pairs: MisclassificationPair[] = rawPairs.map((p) => ({
    ...p,
    pctOfErrors: totalErrors > 0 ? (p.count / totalErrors) * 100 : 0,
  }));

  const samples: MisclassifiedSample[] = [];
  for (let i = 0; i < yTrue.length; i++) {
    if (yTrue[i] !== predictions[i].predictedClass) {
      samples.push({
        rowIndex: i + 1,
        actual: yTrue[i],
        predicted: predictions[i].predictedClass,
        confidence: predictions[i].confidence,
        ruleConditions: predictions[i].path,
        rowPreview: testRows[i],
      });
      if (samples.length >= 15) break;
    }
  }

  return { pairs, samples };
}

export function predictSingleWithPath(
  node: TreeNode,
  row: Record<string, string | number>
): { predictedClass: string; confidence: number; path: string[]; leafId: string } {
  let curr = node;
  const path: string[] = [];

  while (!curr.isLeaf && curr.feature) {
    const val = row[curr.feature];
    if (curr.operator === '<=' && typeof curr.threshold === 'number') {
      const numVal = typeof val === 'number' ? val : Number(val);
      if (Number.isFinite(numVal) && numVal <= curr.threshold && curr.left) {
        path.push(`${curr.feature} <= ${formatNumber(curr.threshold)} (valor: ${formatNumber(numVal)})`);
        curr = curr.left;
      } else if (curr.right) {
        path.push(`${curr.feature} > ${formatNumber(curr.threshold)} (valor: ${Number.isFinite(numVal) ? formatNumber(numVal) : String(val)})`);
        curr = curr.right;
      } else {
        break;
      }
    } else if (curr.operator === 'in' && Array.isArray(curr.threshold)) {
      const strVal = String(val);
      if (curr.threshold.includes(strVal) && curr.left) {
        path.push(`${curr.feature} ∈ {${curr.threshold.join(', ')}} (valor: ${strVal})`);
        curr = curr.left;
      } else if (curr.right) {
        path.push(`${curr.feature} ∉ {${curr.threshold.join(', ')}} (valor: ${strVal})`);
        curr = curr.right;
      } else {
        break;
      }
    } else {
      break;
    }
  }

  return {
    predictedClass: curr.predictedClass,
    confidence: curr.confidence,
    path,
    leafId: curr.id,
  };
}

export function formatNumber(n: number): string {
  if (Math.abs(n) >= 1000) return n.toLocaleString('es-ES', { maximumFractionDigits: 1 });
  if (Number.isInteger(n)) return String(n);
  return n.toFixed(2);
}
