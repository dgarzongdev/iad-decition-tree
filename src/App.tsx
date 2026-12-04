import {
  BarChart3,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  GitBranch,
  Menu,
  Target,
  TrendingUp,
  X,
} from 'lucide-react';
import { useCallback, useMemo, useRef, useState } from 'react';
import { DataWorkspace } from './components/DataWorkspace';
import { EvaluationWorkspace } from './components/EvaluationWorkspace';
import { ExplorationWorkspace } from './components/ExplorationWorkspace';
import { StrategyReportWorkspace } from './components/StrategyReportWorkspace';
import { TargetWorkspace } from './components/TargetWorkspace';
import { TrainingWorkspace } from './components/TrainingWorkspace';
import {
  cleanDatasetRemoveDuplicates,
  parseUploadedFile,
  profileDataset,
  suggestTargetHeuristic,
} from './ml/dataProcessor';
import { optimizeDecisionTreeCV, trainDecisionTreeModel } from './ml/decisionTree';
import { exportExecutiveReportPDF } from './ml/exporters';
import type {
  BusinessContext,
  DataRow,
  DatasetSummary,
  ExecutiveInsights,
  TrainedModelResult,
  TreeHyperparameters,
  VariableType,
} from './ml/types';

type ModuleId = 'data' | 'explore' | 'target' | 'train' | 'evaluate' | 'strategy';

const NAV_ITEMS: Array<{
  id: ModuleId;
  index: string;
  label: string;
  icon: typeof Database;
}> = [
  { id: 'data', index: '01', label: 'Datos y Síntesis', icon: Database },
  { id: 'explore', index: '02', label: 'Exploración y Tipos', icon: BarChart3 },
  { id: 'target', index: '03', label: 'Variable Objetivo', icon: Target },
  { id: 'train', index: '04', label: 'Entrenamiento y Árbol', icon: GitBranch },
  { id: 'evaluate', index: '05', label: 'Evaluación y Reglas', icon: CheckCircle2 },
  { id: 'strategy', index: '06', label: 'Estrategia e Informe', icon: TrendingUp },
];

const DEFAULT_HYPERPARAMS: TreeHyperparameters = {
  criterion: 'gini',
  maxDepth: 4,
  minSamplesSplit: 12,
  minSamplesLeaf: 5,
  ccpAlpha: 0.002,
  trainRatio: 0.7,
  randomSeed: 42,
  stratified: true,
};

export default function App() {
  const [activeModule, setActiveModule] = useState<ModuleId>('data');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Dataset State
  const [datasetMeta, setDatasetMeta] = useState<{
    name: string;
    source: 'upload' | 'synthetic' | 'sample';
    businessContext?: BusinessContext;
  } | null>(null);
  const [rows, setRows] = useState<DataRow[]>([]);
  const [columns, setColumns] = useState<string[]>([]);
  const [typeOverrides, setTypeOverrides] = useState<Record<string, VariableType>>({});

  // Modeling State
  const [targetColumn, setTargetColumn] = useState<string>('');
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>([]);
  const [hyperparameters, setHyperparameters] = useState<TreeHyperparameters>(DEFAULT_HYPERPARAMS);
  const [models, setModels] = useState<TrainedModelResult[]>([]);
  const [activeModelId, setActiveModelId] = useState<string | null>(null);
  const [isOptimizing, setIsOptimizing] = useState(false);

  // Strategy & Insights
  const [insights, setInsights] = useState<ExecutiveInsights | null>(null);
  const treeSvgRef = useRef<SVGSVGElement | null>(null);

  const datasetSummary: DatasetSummary | null = useMemo(() => {
    if (!datasetMeta || rows.length === 0 || columns.length === 0) return null;
    const { profiles, duplicateCount, totalMissingCells } = profileDataset(
      rows,
      columns,
      typeOverrides
    );
    return {
      name: datasetMeta.name,
      source: datasetMeta.source,
      rowCount: rows.length,
      columnCount: columns.length,
      duplicateCount,
      totalMissingCells,
      columns: profiles,
      businessContext: datasetMeta.businessContext,
    };
  }, [datasetMeta, rows, columns, typeOverrides]);

  const activeModel = useMemo(
    () => models.find((m) => m.id === activeModelId) ?? models[0] ?? null,
    [models, activeModelId]
  );

  const columnTypesMap = useMemo(() => {
    const map: Record<string, VariableType> = {};
    if (datasetSummary) {
      for (const c of datasetSummary.columns) {
        map[c.name] = c.type;
      }
    }
    return map;
  }, [datasetSummary]);

  const applyLoadedDataset = useCallback(
    (payload: {
      name: string;
      source: 'upload' | 'synthetic' | 'sample';
      rows: DataRow[];
      columns: string[];
      typeOverrides?: Record<string, VariableType>;
      businessContext?: BusinessContext;
      suggestedTarget?: string;
    }) => {
      const overrides = payload.typeOverrides ?? {};
      const { profiles } = profileDataset(payload.rows, payload.columns, overrides);
      const heuristic = suggestTargetHeuristic(profiles);
      const chosenTarget =
        payload.suggestedTarget && payload.columns.includes(payload.suggestedTarget)
          ? payload.suggestedTarget
          : heuristic.target;

      const validFeatures = profiles
        .filter((p) => p.name !== chosenTarget && !p.isPotentialId && p.uniqueCount > 1)
        .map((p) => p.name);

      setDatasetMeta({
        name: payload.name,
        source: payload.source,
        businessContext: payload.businessContext,
      });
      setRows(payload.rows);
      setColumns(payload.columns);
      setTypeOverrides(overrides);
      setTargetColumn(chosenTarget);
      setSelectedFeatures(validFeatures);
      setModels([]);
      setActiveModelId(null);
      setInsights(null);
    },
    []
  );

  const handleUploadFile = async (file: File) => {
    const parsed = await parseUploadedFile(file);
    applyLoadedDataset({
      name: file.name,
      source: 'upload',
      rows: parsed.rows,
      columns: parsed.columns,
    });
  };

  const handleRemoveDuplicates = () => {
    if (rows.length === 0) return;
    const cleaned = cleanDatasetRemoveDuplicates(rows, columns);
    setRows(cleaned);
    setModels([]);
    setActiveModelId(null);
    setInsights(null);
  };

  const handleChangeColumnType = (columnName: string, newType: VariableType) => {
    setTypeOverrides((prev) => ({ ...prev, [columnName]: newType }));
  };

  const handleChangeTarget = (col: string) => {
    setTargetColumn(col);
    if (datasetSummary) {
      setSelectedFeatures(
        datasetSummary.columns
          .filter((c) => c.name !== col && !c.isPotentialId && c.uniqueCount > 1)
          .map((c) => c.name)
      );
    }
  };

  const handleTrainManual = () => {
    if (!datasetSummary || !targetColumn || selectedFeatures.length === 0) return;
    const modelIndex = models.length + 1;
    const trained = trainDecisionTreeModel({
      name: `Árbol #${modelIndex} (${hyperparameters.criterion.toUpperCase()} · Prof. ${hyperparameters.maxDepth})`,
      rows,
      targetColumn,
      featureColumns: selectedFeatures,
      columnTypes: columnTypesMap,
      hyperparameters,
    });
    setModels((prev) => [trained, ...prev]);
    setActiveModelId(trained.id);
    setInsights(null);
  };

  const handleOptimizeCV = () => {
    if (!datasetSummary || !targetColumn || selectedFeatures.length === 0) return;
    setIsOptimizing(true);
    setTimeout(() => {
      try {
        const { bestModel } = optimizeDecisionTreeCV({
          rows,
          targetColumn,
          featureColumns: selectedFeatures,
          columnTypes: columnTypesMap,
          baseHyperparameters: hyperparameters,
          folds: 5,
        });
        setHyperparameters(bestModel.hyperparameters);
        setModels((prev) => [bestModel, ...prev]);
        setActiveModelId(bestModel.id);
        setInsights(null);
      } finally {
        setIsOptimizing(false);
      }
    }, 30);
  };

  const isModuleDisabled = (id: ModuleId): boolean => {
    if (id === 'data') return false;
    if (!datasetSummary) return true;
    if (id === 'evaluate' || id === 'strategy') return !activeModel;
    return false;
  };

  const handlePrimaryHeaderAction = () => {
    if (!datasetSummary) {
      setActiveModule('data');
      return;
    }
    if (!activeModel) {
      handleTrainManual();
      setActiveModule('train');
      return;
    }
    if (activeModule === 'strategy' && datasetSummary && activeModel) {
      exportExecutiveReportPDF(datasetSummary, activeModel, insights, treeSvgRef.current);
      return;
    }
    setActiveModule('strategy');
  };

  const currentNav = NAV_ITEMS.find((n) => n.id === activeModule) ?? NAV_ITEMS[0];

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#0B1F3A] text-white border-r border-slate-800 z-30">
        <div className="px-5 py-5 border-b border-slate-800/80">
          <div className="text-sm font-bold tracking-tight text-white font-display">
            Decision Tree Studio
          </div>
          <div className="text-xs text-sky-300/90 mt-0.5">Analítica Predictiva</div>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Módulos del estudio">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const disabled = isModuleDisabled(item.id);
            const active = activeModule === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={disabled}
                onClick={() => setActiveModule(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-left text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-sky-500/20 text-white font-semibold'
                    : disabled
                      ? 'text-slate-500 cursor-not-allowed'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-sky-300' : 'text-slate-400'}`} />
                <span className="truncate">
                  {item.index}. {item.label}
                </span>
              </button>
            );
          })}
        </nav>

        <div className="px-5 py-4 border-t border-slate-800/80 text-xs text-slate-400 space-y-1">
          <div className="text-slate-300 font-medium">Motor Determinístico CART</div>
          <div>Gini / Entropía · K-Fold CV · Sin fuga de datos</div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/60"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative w-64 max-w-full bg-[#0B1F3A] text-white flex flex-col z-10">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <span className="text-sm font-bold font-display">Decision Tree Studio</span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="p-1.5 text-slate-300 hover:text-white cursor-pointer"
                aria-label="Cerrar menú"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const disabled = isModuleDisabled(item.id);
                const active = activeModule === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      setActiveModule(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-left text-xs font-medium ${
                      active
                        ? 'bg-sky-500/20 text-white font-semibold'
                        : disabled
                          ? 'text-slate-500'
                          : 'text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>
                      {item.index}. {item.label}
                    </span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Clean 3-Zone Top Bar */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 px-6 py-3.5 flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 cursor-pointer"
              aria-label="Abrir navegación"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm font-semibold text-slate-900 whitespace-nowrap truncate">
              Decision Tree Analytics Studio
            </div>
            <span className="hidden sm:inline text-slate-300" aria-hidden="true">
              /
            </span>
            <span className="hidden sm:inline text-xs font-medium text-slate-600 whitespace-nowrap truncate">
              {currentNav.label}
            </span>
          </div>

          {/* Unboxed Metadata Strip */}
          <div className="hidden md:flex items-center gap-2 text-xs text-slate-500 whitespace-nowrap truncate">
            {datasetSummary ? (
              <>
                <span className="font-medium text-slate-800 truncate max-w-[180px]">
                  {datasetSummary.name}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{datasetSummary.rowCount} reg.</span>
                {targetColumn && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">Objetivo: {targetColumn}</span>
                  </>
                )}
                {activeModel && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-emerald-700 font-semibold">
                      Acc {(activeModel.testMetrics.accuracy * 100).toFixed(1)}%
                    </span>
                  </>
                )}
              </>
            ) : (
              <span>Sin dataset cargado</span>
            )}
          </div>

          <div className="shrink-0">
            <button
              type="button"
              onClick={handlePrimaryHeaderAction}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0B1F3A] hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {!datasetSummary
                ? 'Cargar o sintetizar'
                : !activeModel
                  ? 'Entrenar modelo'
                  : activeModule === 'strategy'
                    ? 'Exportar PDF'
                    : 'Ir a informe'}
            </button>
          </div>
        </header>

        {/* Active Module Viewport */}
        <main className="flex-1 px-6 py-8 max-w-7xl w-full mx-auto">
          {activeModule === 'data' && (
            <DataWorkspace
              dataset={datasetSummary}
              rows={rows}
              columns={columns}
              onLoadDataset={applyLoadedDataset}
              onUploadFile={handleUploadFile}
              onRemoveDuplicates={handleRemoveDuplicates}
              onContinueToExplore={() => setActiveModule('explore')}
            />
          )}

          {activeModule === 'explore' && datasetSummary && (
            <ExplorationWorkspace
              dataset={datasetSummary}
              onChangeColumnType={handleChangeColumnType}
              onRemoveDuplicates={handleRemoveDuplicates}
              onContinueToTarget={() => setActiveModule('target')}
            />
          )}

          {activeModule === 'target' && datasetSummary && (
            <TargetWorkspace
              dataset={datasetSummary}
              targetColumn={targetColumn}
              selectedFeatures={selectedFeatures}
              onChangeTarget={handleChangeTarget}
              onChangeFeatures={setSelectedFeatures}
              onContinueToTrain={() => setActiveModule('train')}
            />
          )}

          {activeModule === 'train' && datasetSummary && (
            <TrainingWorkspace
              hyperparameters={hyperparameters}
              onChangeHyperparameters={setHyperparameters}
              models={models}
              activeModel={activeModel}
              onSelectModel={setActiveModelId}
              onTrainManual={handleTrainManual}
              onOptimizeCV={handleOptimizeCV}
              isOptimizing={isOptimizing}
              onContinueToEvaluation={() => setActiveModule('evaluate')}
              treeSvgRef={treeSvgRef}
            />
          )}

          {activeModule === 'evaluate' && activeModel && (
            <EvaluationWorkspace
              model={activeModel}
              onContinueToStrategy={() => setActiveModule('strategy')}
            />
          )}

          {activeModule === 'strategy' && datasetSummary && activeModel && (
            <StrategyReportWorkspace
              dataset={datasetSummary}
              model={activeModel}
              insights={insights}
              onUpdateInsights={setInsights}
              onUpdateBusinessContext={(ctx) =>
                setDatasetMeta((prev) => (prev ? { ...prev, businessContext: ctx } : prev))
              }
              treeSvgRef={treeSvgRef}
            />
          )}

          {/* Guard Empty State for sub-modules if navigated directly */}
          {activeModule !== 'data' && !datasetSummary && (
            <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
              <FileSpreadsheet className="w-10 h-10 text-slate-300 mx-auto" />
              <h3 className="text-base font-bold text-slate-900">Carga o genera un dataset primero</h3>
              <button
                type="button"
                onClick={() => setActiveModule('data')}
                className="px-4 py-2 text-xs font-semibold text-white bg-sky-700 rounded-lg cursor-pointer"
              >
                Ir a Datos y Síntesis
              </button>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
