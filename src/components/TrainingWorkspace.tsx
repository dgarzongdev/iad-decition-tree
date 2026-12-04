import { GitBranch, Play, Sliders, Sparkles, Trophy } from 'lucide-react';
import { useState } from 'react';
import type { SplitCriterion, TrainedModelResult, TreeHyperparameters } from '../ml/types';
import { DecisionTreeD3 } from './DecisionTreeD3';
import { HelpTooltip } from './HelpTooltip';

interface TrainingWorkspaceProps {
  hyperparameters: TreeHyperparameters;
  onChangeHyperparameters: (next: TreeHyperparameters) => void;
  models: TrainedModelResult[];
  activeModel: TrainedModelResult | null;
  onSelectModel: (id: string) => void;
  onTrainManual: () => void;
  onOptimizeCV: () => void;
  isOptimizing: boolean;
  onContinueToEvaluation: () => void;
  treeSvgRef: React.RefObject<SVGSVGElement | null>;
}

const SPLIT_PRESETS = [
  { label: '70 / 30 (Predeterminado)', value: 0.7 },
  { label: '80 / 20', value: 0.8 },
  { label: '75 / 25', value: 0.75 },
];

export function TrainingWorkspace({
  hyperparameters,
  onChangeHyperparameters,
  models,
  activeModel,
  onSelectModel,
  onTrainManual,
  onOptimizeCV,
  isOptimizing,
  onContinueToEvaluation,
  treeSvgRef,
}: TrainingWorkspaceProps) {
  const [customSplit, setCustomSplit] = useState(false);

  const update = <K extends keyof TreeHyperparameters>(key: K, val: TreeHyperparameters[K]) => {
    onChangeHyperparameters({ ...hyperparameters, [key]: val });
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            04. Entrenamiento, Optimización CV y Árbol de Decisión
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Configura la división entrenamiento/prueba sin fuga de datos, ajusta hiperparámetros manualmente o ejecuta validación cruzada automática.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onTrainManual}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            Entrenar árbol
          </button>
          <button
            type="button"
            onClick={onOptimizeCV}
            disabled={isOptimizing}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B1F3A] hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
            {isOptimizing ? 'Optimizando (5-Fold CV)...' : 'Optimizar con Validación Cruzada'}
          </button>
          {activeModel && (
            <button
              type="button"
              onClick={onContinueToEvaluation}
              className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Ver evaluación y reglas
            </button>
          )}
        </div>
      </div>

      {/* Hyperparameter & Split Config */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-sky-700" />
            <h3 className="text-base font-bold text-slate-900">Parámetros del Modelo</h3>
          </div>

          {/* Train / Test Split */}
          <div className="space-y-2 border-b border-slate-100 pb-4">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700">
                División Entrenamiento / Prueba
                <HelpTooltip
                  title="División Train/Test"
                  text="Separa los registros antes de imputar valores faltantes o entrenar, garantizando que el conjunto de prueba evalúe datos nunca vistos (sin fuga de información)."
                />
              </label>
              <button
                type="button"
                onClick={() => setCustomSplit((v) => !v)}
                className="text-xs font-medium text-sky-700 hover:underline cursor-pointer"
              >
                {customSplit ? 'Usar presets' : 'Personalizado'}
              </button>
            </div>

            {!customSplit ? (
              <select
                value={hyperparameters.trainRatio}
                onChange={(e) => update('trainRatio', Number(e.target.value))}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white text-slate-800"
              >
                {SPLIT_PRESETS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            ) : (
              <div className="space-y-1">
                <input
                  type="range"
                  min={50}
                  max={90}
                  step={5}
                  value={Math.round(hyperparameters.trainRatio * 100)}
                  onChange={(e) => update('trainRatio', Number(e.target.value) / 100)}
                  className="w-full accent-sky-700"
                />
                <div className="text-xs font-mono tabular-nums text-slate-600 flex justify-between">
                  <span>Entrenamiento: {Math.round(hyperparameters.trainRatio * 100)}%</span>
                  <span>Prueba: {Math.round((1 - hyperparameters.trainRatio) * 100)}%</span>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 pt-2">
              <div>
                <label className="block text-xs text-slate-600 mb-1">Semilla aleatoria</label>
                <input
                  type="number"
                  value={hyperparameters.randomSeed}
                  onChange={(e) => update('randomSeed', Number(e.target.value) || 42)}
                  className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums border border-slate-300 rounded-lg"
                />
              </div>
              <div className="flex items-end pb-1">
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hyperparameters.stratified}
                    onChange={(e) => update('stratified', e.target.checked)}
                    className="rounded accent-emerald-600"
                  />
                  <span>Muestreo estratificado</span>
                </label>
              </div>
            </div>
          </div>

          {/* Tree Hyperparameters */}
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Criterio de pureza
                <HelpTooltip
                  title="Gini vs Entropía"
                  text="Gini mide la probabilidad de clasificar incorrectamente un elemento aleatorio (rápido y estándar CART). Entropía mide la ganancia de información teórica."
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['gini', 'entropy'] as SplitCriterion[]).map((crit) => (
                  <button
                    key={crit}
                    type="button"
                    onClick={() => update('criterion', crit)}
                    className={`py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                      hyperparameters.criterion === crit
                        ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {crit === 'gini' ? 'Índice Gini' : 'Entropía'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-semibold text-slate-700">Profundidad máxima</span>
                <span className="font-mono tabular-nums font-semibold text-sky-800">
                  {hyperparameters.maxDepth} niveles
                </span>
              </div>
              <input
                type="range"
                min={2}
                max={10}
                value={hyperparameters.maxDepth}
                onChange={(e) => update('maxDepth', Number(e.target.value))}
                className="w-full accent-sky-700"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-semibold text-slate-700">Mín. registros por división</span>
                <span className="font-mono tabular-nums font-semibold text-sky-800">
                  {hyperparameters.minSamplesSplit}
                </span>
              </div>
              <input
                type="range"
                min={2}
                max={50}
                value={hyperparameters.minSamplesSplit}
                onChange={(e) => update('minSamplesSplit', Number(e.target.value))}
                className="w-full accent-sky-700"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-semibold text-slate-700">Mín. registros por hoja</span>
                <span className="font-mono tabular-nums font-semibold text-sky-800">
                  {hyperparameters.minSamplesLeaf}
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={30}
                value={hyperparameters.minSamplesLeaf}
                onChange={(e) => update('minSamplesLeaf', Number(e.target.value))}
                className="w-full accent-sky-700"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-semibold text-slate-700">
                  Poda de complejidad (ccp_alpha)
                  <HelpTooltip
                    title="Poda (Cost-Complexity Pruning)"
                    text="Colapsa ramas débiles cuya ganancia de pureza no compensa su complejidad. Valores mayores producen árboles más simples y resistentes al sobreajuste."
                  />
                </span>
                <span className="font-mono tabular-nums font-semibold text-sky-800">
                  {hyperparameters.ccpAlpha.toFixed(3)}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={0.04}
                step={0.002}
                value={hyperparameters.ccpAlpha}
                onChange={(e) => update('ccpAlpha', Number(e.target.value))}
                className="w-full accent-emerald-600"
              />
            </div>
          </div>
        </div>

        {/* Right: Tree Canvas or Prompt */}
        <div className="lg:col-span-8 space-y-6">
          {!activeModel ? (
            <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
              <GitBranch className="w-10 h-10 text-slate-300 mx-auto" />
              <h3 className="text-base font-bold text-slate-900">
                Listo para entrenar tu Árbol de Decisión
              </h3>
              <p className="text-xs text-slate-600 max-w-md mx-auto">
                Pulsa &ldquo;Entrenar árbol&rdquo; con la configuración actual o &ldquo;Optimizar con Validación Cruzada&rdquo; para buscar automáticamente los mejores hiperparámetros.
              </p>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span>Modelo activo</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {activeModel.trainCount} train / {activeModel.testCount} test
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {activeModel.leafCount} hojas · Prof. {activeModel.actualMaxDepth}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900 mt-0.5">{activeModel.name}</h3>
                </div>

                <div className="flex items-center gap-4 text-xs">
                  <div>
                    <div className="text-slate-500">Accuracy Prueba</div>
                    <div className="text-base font-bold font-mono tabular-nums text-emerald-700">
                      {(activeModel.testMetrics.accuracy * 100).toFixed(1)}%
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Balanced Acc.</div>
                    <div className="text-base font-bold font-mono tabular-nums text-sky-800">
                      {(activeModel.testMetrics.balancedAccuracy * 100).toFixed(1)}%
                    </div>
                  </div>
                </div>
              </div>

              <DecisionTreeD3
                tree={activeModel.tree}
                criterion={activeModel.hyperparameters.criterion}
                classLabels={activeModel.classLabels}
                svgRefExternal={treeSvgRef}
              />
            </div>
          )}

          {/* Model Comparison Table */}
          {models.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-emerald-600" />
                <h3 className="text-base font-bold text-slate-900">
                  Comparativa de Modelos Entrenados ({models.length})
                </h3>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200">
                      <th className="px-3 py-2.5 font-semibold text-slate-700">Modelo</th>
                      <th className="px-3 py-2.5 font-semibold text-slate-700">Criterio</th>
                      <th className="px-3 py-2.5 font-semibold text-slate-700 text-right">Prof. / Hojas</th>
                      <th className="px-3 py-2.5 font-semibold text-slate-700 text-right">Train Acc</th>
                      <th className="px-3 py-2.5 font-semibold text-slate-700 text-right">Test Acc</th>
                      <th className="px-3 py-2.5 font-semibold text-slate-700 text-right">Bal. Acc</th>
                      <th className="px-3 py-2.5 font-semibold text-slate-700 text-right">F1 Macro</th>
                      <th className="px-3 py-2.5 font-semibold text-slate-700">Diagnóstico</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {models.map((m) => {
                      const isSel = m.id === activeModel?.id;
                      return (
                        <tr
                          key={m.id}
                          onClick={() => onSelectModel(m.id)}
                          className={`cursor-pointer transition-colors ${
                            isSel ? 'bg-sky-50/80' : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="px-3 py-2.5 font-semibold text-slate-900 whitespace-nowrap">
                            {m.name}
                          </td>
                          <td className="px-3 py-2.5 font-mono text-slate-700">
                            {m.hyperparameters.criterion} (α={m.hyperparameters.ccpAlpha})
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                            {m.actualMaxDepth} / {m.leafCount}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                            {(m.trainMetrics.accuracy * 100).toFixed(1)}%
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold text-emerald-700">
                            {(m.testMetrics.accuracy * 100).toFixed(1)}%
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold text-sky-800">
                            {(m.testMetrics.balancedAccuracy * 100).toFixed(1)}%
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                            {(m.testMetrics.f1Macro * 100).toFixed(1)}%
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <span
                              className={`text-xs font-semibold ${
                                m.fitDiagnostic.status === 'optimal'
                                  ? 'text-emerald-700'
                                  : m.fitDiagnostic.status === 'overfitting'
                                    ? 'text-amber-700'
                                    : 'text-red-700'
                              }`}
                            >
                              {m.fitDiagnostic.status === 'optimal'
                                ? 'Equilibrado'
                                : m.fitDiagnostic.status === 'overfitting'
                                  ? 'Sobreajuste'
                                  : 'Subajuste'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
