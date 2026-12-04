export type VariableType = 'numeric' | 'categorical' | 'factor';

export type DataValue = string | number | boolean | null;
export type DataRow = Record<string, DataValue>;

export interface NumericStats {
  count: number;
  missing: number;
  mean: number;
  median: number;
  std: number;
  variance: number;
  min: number;
  q1: number;
  q3: number;
  max: number;
  iqr: number;
  outliersCount: number;
  histogram: Array<{
    bin: string;
    start: number;
    end: number;
    count: number;
    pct: number;
  }>;
  boxplot: {
    min: number;
    whiskerLow: number;
    q1: number;
    median: number;
    q3: number;
    whiskerHigh: number;
    max: number;
  };
}

export interface CategoricalStats {
  count: number;
  missing: number;
  uniqueCount: number;
  mode: string;
  frequencies: Array<{
    value: string;
    count: number;
    pct: number;
  }>;
}

export interface ColumnProfile {
  name: string;
  label: string;
  type: VariableType;
  inferredType: VariableType;
  uniqueCount: number;
  missingCount: number;
  missingPct: number;
  isPotentialId: boolean;
  sampleValues: string[];
  numericStats?: NumericStats;
  categoricalStats?: CategoricalStats;
}

export interface DatasetSummary {
  name: string;
  source: 'upload' | 'synthetic' | 'sample';
  rowCount: number;
  columnCount: number;
  duplicateCount: number;
  totalMissingCells: number;
  columns: ColumnProfile[];
  businessContext?: BusinessContext;
}

export interface BusinessContext {
  company: string;
  sector: string;
  problem: string;
  objective: string;
  variablesOfInterest: string;
  scenarioSummary?: string;
}

export type SplitCriterion = 'gini' | 'entropy';

export interface TreeHyperparameters {
  criterion: SplitCriterion;
  maxDepth: number;
  minSamplesSplit: number;
  minSamplesLeaf: number;
  ccpAlpha: number;
  trainRatio: number; // e.g., 0.7
  randomSeed: number;
  stratified: boolean;
}

export interface TreeNode {
  id: string;
  depth: number;
  isLeaf: boolean;
  feature?: string;
  featureType?: VariableType;
  operator?: '<=' | 'in';
  threshold?: number | string[];
  splitLabel?: string;
  trueBranchLabel?: string;
  falseBranchLabel?: string;
  samples: number;
  impurity: number;
  impurityDecrease: number;
  classCounts: Record<string, number>;
  classDistribution: Array<{ label: string; count: number; pct: number }>;
  predictedClass: string;
  confidence: number;
  left?: TreeNode;
  right?: TreeNode;
}

export interface DecisionRule {
  id: string;
  leafId: string;
  conditions: string[];
  predictedClass: string;
  samples: number;
  supportPct: number;
  confidence: number;
  classDistribution: Array<{ label: string; count: number; pct: number }>;
  naturalLanguage: string;
  profileName: string;
}

export interface FeatureImportance {
  feature: string;
  importance: number; // 0 to 1, sums to 1
  importancePct: number;
  splitsCount: number;
}

export interface PerClassMetrics {
  label: string;
  support: number;
  tp: number;
  fp: number;
  fn: number;
  tn: number;
  precision: number;
  recall: number;
  f1: number;
  specificity: number;
}

export interface EvaluationMetrics {
  labels: string[];
  confusionMatrix: number[][]; // [actualIdx][predictedIdx]
  accuracy: number;
  balancedAccuracy: number;
  precisionMacro: number;
  recallMacro: number;
  f1Macro: number;
  specificityMacro: number;
  perClass: PerClassMetrics[];
}

export interface MisclassificationPair {
  actual: string;
  predicted: string;
  count: number;
  pctOfErrors: number;
}

export interface MisclassifiedSample {
  rowIndex: number;
  actual: string;
  predicted: string;
  confidence: number;
  ruleConditions: string[];
  rowPreview: Record<string, string | number>;
}

export interface FitDiagnostic {
  status: 'optimal' | 'overfitting' | 'underfitting';
  label: string;
  trainAccuracy: number;
  testAccuracy: number;
  trainBalancedAccuracy: number;
  testBalancedAccuracy: number;
  gap: number;
  explanation: string;
  recommendation: string;
}

export interface CVGridResult {
  criterion: SplitCriterion;
  maxDepth: number;
  minSamplesSplit: number;
  minSamplesLeaf: number;
  ccpAlpha: number;
  cvMeanBalancedAccuracy: number;
  cvStdBalancedAccuracy: number;
  cvMeanAccuracy: number;
  cvMeanF1Macro: number;
  avgLeaves: number;
}

export interface TrainedModelResult {
  id: string;
  name: string;
  createdAt: string;
  isOptimizedCV: boolean;
  targetColumn: string;
  featureColumns: string[];
  problemType: 'binary' | 'multiclass';
  classLabels: string[];
  hyperparameters: TreeHyperparameters;
  trainCount: number;
  testCount: number;
  tree: TreeNode;
  nodeCount: number;
  leafCount: number;
  actualMaxDepth: number;
  featureImportances: FeatureImportance[];
  rules: DecisionRule[];
  trainMetrics: EvaluationMetrics;
  testMetrics: EvaluationMetrics;
  fitDiagnostic: FitDiagnostic;
  misclassificationPairs: MisclassificationPair[];
  misclassifiedSamples: MisclassifiedSample[];
  imputationSummary: Record<string, string | number>;
  cvResults?: CVGridResult[];
}

export interface BusinessRecommendation {
  perspectiva: 'marketing' | 'estrategia' | 'comunicacion' | 'segmentacion';
  titulo: string;
  hallazgo: string;
  evidenciaEstadistica: string;
  interpretacionEmpresarial: string;
  accionSugerida: string;
  kpiSeguimiento: string;
}

export interface CausalityNote {
  variable: string;
  relacionObservada: string;
  clasificacion: 'Correlación' | 'Predicción' | 'Posible Causalidad / Requiere Experimento';
  explicacion: string;
  validacionRecomendada: string;
}

export interface ExecutiveInsights {
  resumenEjecutivo: string;
  recomendaciones: BusinessRecommendation[];
  analisisCausalidad: CausalityNote[];
  advertenciasMetodologicas: string[];
}
