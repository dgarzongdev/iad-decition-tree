import { AlertTriangle, CheckSquare, Square, Target, Wand2 } from 'lucide-react';
import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { suggestTargetHeuristic } from '../ml/dataProcessor';
import type { DatasetSummary } from '../ml/types';
import { HelpTooltip } from './HelpTooltip';

interface TargetWorkspaceProps {
  dataset: DatasetSummary;
  targetColumn: string;
  selectedFeatures: string[];
  onChangeTarget: (col: string) => void;
  onChangeFeatures: (cols: string[]) => void;
  onContinueToTrain: () => void;
}

export function TargetWorkspace({
  dataset,
  targetColumn,
  selectedFeatures,
  onChangeTarget,
  onChangeFeatures,
  onContinueToTrain,
}: TargetWorkspaceProps) {
  const [recommendationNote, setRecommendationNote] = useState<{
    reason: string;
    leakageWarnings: string[];
  } | null>(null);

  const targetProfile = dataset.columns.find((c) => c.name === targetColumn);
  const isTargetContinuous =
    targetProfile?.type === 'numeric' && (targetProfile.uniqueCount ?? 0) > 12;

  const classDistribution = targetProfile?.categoricalStats?.frequencies ?? [];
  const problemType =
    (targetProfile?.uniqueCount ?? 0) <= 2 ? 'Clasificación binaria' : 'Clasificación multiclase';

  const handleDeterministicSuggestion = () => {
    const sug = suggestTargetHeuristic(dataset.columns);
    if (sug.target) {
      onChangeTarget(sug.target);
      onChangeFeatures(sug.recommendedFeatures);
      setRecommendationNote({
        reason: sug.reason,
        leakageWarnings: dataset.columns
          .filter((c) => c.isPotentialId)
          .map((c) => `${c.name} excluida automáticamente por ser un identificador único.`),
      });
    }
  };

  const toggleFeature = (colName: string) => {
    if (colName === targetColumn) return;
    if (selectedFeatures.includes(colName)) {
      onChangeFeatures(selectedFeatures.filter((f) => f !== colName));
    } else {
      onChangeFeatures([...selectedFeatures, colName]);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            03. Variable Dependiente (Objetivo) y Predictores
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Define qué resultado deseas predecir y qué variables independientes aportan señal real sin fuga de información.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleDeterministicSuggestion}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0B1F3A] hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Wand2 className="w-3.5 h-3.5 text-sky-300" />
            Sugerir objetivo y predictores
          </button>
          <button
            type="button"
            disabled={!targetColumn || selectedFeatures.length === 0 || isTargetContinuous}
            onClick={onContinueToTrain}
            className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Configurar árbol
          </button>
        </div>
      </div>

      {recommendationNote && (
        <div className="p-4 bg-sky-50/70 border border-sky-200 rounded-xl space-y-2 text-xs">
          <div className="font-semibold text-sky-900">Sugerencia estadística aplicada</div>
          <p className="text-slate-700 leading-relaxed">{recommendationNote.reason}</p>
          {recommendationNote.leakageWarnings.length > 0 && (
            <ul className="list-disc pl-4 text-amber-800 space-y-0.5">
              {recommendationNote.leakageWarnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Target Selector & Balance */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4 text-sky-700" />
            <h3 className="text-base font-bold text-slate-900">
              Variable Dependiente (Y)
              <HelpTooltip
                title="Variable objetivo"
                text="Es el resultado que el árbol de decisión aprenderá a clasificar (por ejemplo: Abandono Sí/No o Nivel de Riesgo Bajo/Medio/Alto)."
              />
            </h3>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Seleccionar variable objetivo
            </label>
            <select
              value={targetColumn}
              onChange={(e) => onChangeTarget(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-600"
            >
              {dataset.columns.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name} ({c.type} · {c.uniqueCount} únicos)
                </option>
              ))}
            </select>
          </div>

          {targetProfile && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-xs text-slate-600 border-t border-slate-100 pt-3">
                <span className="font-semibold text-slate-900">{problemType}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{targetProfile.uniqueCount} clases</span>
                <span aria-hidden="true">·</span>
                <span>{targetProfile.missingCount} faltantes</span>
              </div>

              {isTargetContinuous ? (
                <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                  <span>
                    Esta columna tiene {targetProfile.uniqueCount} valores numéricos distintos. Para clasificación con árboles de decisión, selecciona una variable categórica/factor (2 a 10 clases) o cambia su tipo si representa categorías discretas.
                  </span>
                </div>
              ) : classDistribution.length > 0 ? (
                <div className="h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={classDistribution}
                      margin={{ top: 6, right: 12, left: 0, bottom: 6 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="value" tick={{ fontSize: 11, fill: '#334155' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#334155' }} />
                      <Tooltip
                        formatter={(val: unknown) => [`${val} registros`, 'Casos']}
                        contentStyle={{ fontSize: 12, borderRadius: 8 }}
                      />
                      <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                        {classDistribution.map((_, idx) => (
                          <Cell
                            key={idx}
                            fill={idx === 0 ? '#0b1f3a' : idx === 1 ? '#0284c7' : '#059669'}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : null}
            </div>
          )}
        </div>

        {/* Right: Independent Variables Selection */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Variables Independientes / Predictoras (X)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Seleccionadas {selectedFeatures.length} variables. Las columnas tipo ID o con 1 único valor se excluyen para evitar memorización y fugas de datos.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                const validAll = dataset.columns
                  .filter((c) => c.name !== targetColumn && !c.isPotentialId && c.uniqueCount > 1)
                  .map((c) => c.name);
                onChangeFeatures(validAll);
              }}
              className="text-xs font-semibold text-sky-700 hover:text-sky-900 whitespace-nowrap cursor-pointer"
            >
              Seleccionar válidas
            </button>
          </div>

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg max-h-[380px] overflow-y-auto">
            {dataset.columns
              .filter((c) => c.name !== targetColumn)
              .map((col) => {
                const checked = selectedFeatures.includes(col.name);
                return (
                  <label
                    key={col.name}
                    className={`flex items-center justify-between gap-4 px-4 py-3 cursor-pointer transition-colors ${
                      checked ? 'bg-sky-50/40' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => toggleFeature(col.name)}
                        className="text-sky-700 shrink-0 cursor-pointer"
                        aria-label={`Incluir ${col.name}`}
                      >
                        {checked ? (
                          <CheckSquare className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-400" />
                        )}
                      </button>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-slate-900 truncate">
                            {col.name}
                          </span>
                          {col.isPotentialId && (
                            <span className="text-[11px] font-semibold text-amber-700">
                              Posible ID / Fuga
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 truncate">
                          Ejemplos: {col.sampleValues.join(', ') || '—'}
                        </div>
                      </div>
                    </div>

                    <div className="text-right text-xs text-slate-500 font-mono tabular-nums shrink-0">
                      {col.type} · {col.uniqueCount} ún.
                    </div>
                  </label>
                );
              })}
          </div>
        </div>
      </div>
    </div>
  );
}
