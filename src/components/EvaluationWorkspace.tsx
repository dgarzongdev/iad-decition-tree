import { AlertTriangle, CheckCircle2, FileText, GitCommit } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { TrainedModelResult } from '../ml/types';
import { HelpTooltip } from './HelpTooltip';

interface EvaluationWorkspaceProps {
  model: TrainedModelResult;
  onContinueToStrategy: () => void;
}

export function EvaluationWorkspace({ model, onContinueToStrategy }: EvaluationWorkspaceProps) {
  const { testMetrics, trainMetrics, fitDiagnostic, featureImportances, rules } = model;
  const maxMatrixVal = Math.max(1, ...testMetrics.confusionMatrix.flat());

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            05. Evaluación del Modelo, Matriz de Confusión y Reglas
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Métricas determinísticas sobre el conjunto de prueba ({model.testCount} registros no vistos), diagnóstico de sobreajuste y reglas extraídas del árbol.
          </p>
        </div>

        <button
          type="button"
          onClick={onContinueToStrategy}
          className="px-4 py-2.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start cursor-pointer"
        >
          Generar insights e informe
        </button>
      </div>

      {/* KPI Metrics Row */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {[
          {
            label: 'Accuracy',
            val: testMetrics.accuracy,
            sub: `Train: ${(trainMetrics.accuracy * 100).toFixed(1)}%`,
            tip: 'Porcentaje total de predicciones correctas sobre los datos de prueba.',
          },
          {
            label: 'Balanced Accuracy',
            val: testMetrics.balancedAccuracy,
            sub: `Train: ${(trainMetrics.balancedAccuracy * 100).toFixed(1)}%`,
            tip: 'Promedio del Recall por cada clase. Ideal cuando las clases tienen distinto tamaño.',
          },
          {
            label: 'Precision Macro',
            val: testMetrics.precisionMacro,
            sub: 'Promedio por clase',
            tip: 'De cada caso predicho en una clase, qué proporción realmente pertenece a ella.',
          },
          {
            label: 'Recall (Sensibilidad)',
            val: testMetrics.recallMacro,
            sub: 'Cobertura real',
            tip: 'De todos los casos reales de una clase, qué proporción logró detectar el modelo.',
          },
          {
            label: 'F1-Score Macro',
            val: testMetrics.f1Macro,
            sub: 'Media armónica',
            tip: 'Equilibrio entre Precision y Recall.',
          },
          {
            label: 'Especificidad Macro',
            val: testMetrics.specificityMacro,
            sub: 'Tasa verdaderos neg.',
            tip: 'Capacidad de descartar correctamente los casos que no pertenecen a cada clase.',
          },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500 font-medium flex items-center">
              <span>{kpi.label}</span>
              <HelpTooltip title={kpi.label} text={kpi.tip} />
            </div>
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
              {(kpi.val * 100).toFixed(1)}%
            </div>
            <div className="text-xs text-slate-500 font-mono tabular-nums mt-1">{kpi.sub}</div>
          </div>
        ))}
      </div>

      {/* Overfitting / Underfitting Diagnostic */}
      <div
        className={`p-5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
          fitDiagnostic.status === 'optimal'
            ? 'bg-emerald-50/70 border-emerald-200'
            : fitDiagnostic.status === 'overfitting'
              ? 'bg-amber-50/70 border-amber-200'
              : 'bg-red-50/70 border-red-200'
        }`}
      >
        <div className="flex items-start gap-3">
          {fitDiagnostic.status === 'optimal' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          )}
          <div>
            <div className="text-sm font-bold text-slate-900">{fitDiagnostic.label}</div>
            <p className="text-xs text-slate-700 mt-1 leading-relaxed">{fitDiagnostic.explanation}</p>
            <p className="text-xs font-medium text-slate-800 mt-1">{fitDiagnostic.recommendation}</p>
          </div>
        </div>

        <div className="flex items-center gap-5 shrink-0 font-mono tabular-nums text-xs border-t sm:border-t-0 pt-3 sm:pt-0 border-slate-200">
          <div>
            <div className="text-slate-500">Train Acc</div>
            <div className="font-bold text-slate-900">{(fitDiagnostic.trainAccuracy * 100).toFixed(1)}%</div>
          </div>
          <div>
            <div className="text-slate-500">Test Acc</div>
            <div className="font-bold text-slate-900">{(fitDiagnostic.testAccuracy * 100).toFixed(1)}%</div>
          </div>
          <div>
            <div className="text-slate-500">Brecha</div>
            <div className="font-bold text-slate-900">{(fitDiagnostic.gap * 100).toFixed(1)} pts</div>
          </div>
        </div>
      </div>

      {/* Confusion Matrix & Per-Class Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Matriz de Confusión (Conjunto de Prueba)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Filas: clase real · Columnas: clase predicha. La diagonal muestra los aciertos.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr>
                  <th className="p-2 text-left text-slate-500 font-medium border-b border-slate-200">
                    Real \ Predicho
                  </th>
                  {testMetrics.labels.map((lbl) => (
                    <th
                      key={lbl}
                      className="p-2 text-center font-semibold text-slate-800 border-b border-slate-200"
                    >
                      {lbl}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {testMetrics.labels.map((actual, rIdx) => (
                  <tr key={actual}>
                    <td className="p-2 font-semibold text-slate-800 border-r border-slate-200 whitespace-nowrap">
                      {actual}
                    </td>
                    {testMetrics.labels.map((pred, cIdx) => {
                      const val = testMetrics.confusionMatrix[rIdx][cIdx];
                      const isDiag = rIdx === cIdx;
                      const intensity = val / maxMatrixVal;
                      const bg = isDiag
                        ? `rgba(5, 150, 105, ${0.12 + intensity * 0.35})`
                        : val > 0
                          ? `rgba(220, 38, 38, ${0.08 + intensity * 0.25})`
                          : '#f8fafc';
                      return (
                        <td
                          key={pred}
                          style={{ backgroundColor: bg }}
                          className="p-3 text-center font-mono tabular-nums font-bold text-slate-900 border border-slate-200"
                        >
                          {val}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h3 className="text-base font-bold text-slate-900">Desempeño Detallado por Clase</h3>
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="px-3 py-2.5 font-semibold text-slate-700">Clase</th>
                  <th className="px-3 py-2.5 font-semibold text-slate-700 text-right">Soporte</th>
                  <th className="px-3 py-2.5 font-semibold text-slate-700 text-right">Precision</th>
                  <th className="px-3 py-2.5 font-semibold text-slate-700 text-right">Recall</th>
                  <th className="px-3 py-2.5 font-semibold text-slate-700 text-right">F1-Score</th>
                  <th className="px-3 py-2.5 font-semibold text-slate-700 text-right">Especificidad</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {testMetrics.perClass.map((pc) => (
                  <tr key={pc.label} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5 font-semibold text-slate-900">{pc.label}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                      {pc.support}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-800">
                      {(pc.precision * 100).toFixed(1)}%
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-800">
                      {(pc.recall * 100).toFixed(1)}%
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold text-sky-800">
                      {(pc.f1 * 100).toFixed(1)}%
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                      {(pc.specificity * 100).toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Error Analysis */}
          <div className="pt-2 space-y-2">
            <h4 className="text-xs font-bold text-slate-800">Análisis de Errores de Clasificación</h4>
            {model.misclassificationPairs.length === 0 ? (
              <p className="text-xs text-emerald-700">
                No se registraron errores de clasificación en el conjunto de prueba.
              </p>
            ) : (
              <div className="space-y-1.5">
                {model.misclassificationPairs.map((pair, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    <span>
                      Real: <strong className="text-slate-900">{pair.actual}</strong> → Predicho:{' '}
                      <strong className="text-red-700">{pair.predicted}</strong>
                    </span>
                    <span className="font-mono tabular-nums text-slate-700">
                      {pair.count} casos ({pair.pctOfErrors.toFixed(1)}% de errores)
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Feature Importances & Extracted Rules */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">Importancia de Variables</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Contribución relativa de cada variable en la reducción total de impureza ({model.hyperparameters.criterion}).
            </p>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={featureImportances.slice(0, 10)}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" unit="%" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis
                  type="category"
                  dataKey="feature"
                  width={130}
                  tick={{ fontSize: 11, fill: '#0f172a' }}
                />
                <Tooltip
                  formatter={(v: unknown) => [`${v}%`, 'Importancia']}
                  contentStyle={{ fontSize: 12, borderRadius: 8 }}
                />
                <Bar dataKey="importancePct" radius={[0, 4, 4, 0]}>
                  {featureImportances.slice(0, 10).map((_, idx) => (
                    <Cell key={idx} fill={idx === 0 ? '#0b1f3a' : idx < 3 ? '#0284c7' : '#38bdf8'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-sky-700" />
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Reglas de Decisión y Perfiles Descubiertos ({rules.length})
              </h3>
              <p className="text-xs text-slate-500">
                Extraídas directamente de las hojas terminales del árbol entrenado, ordenadas por volumen de soporte.
              </p>
            </div>
          </div>

          <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
            {rules.map((rule) => (
              <div
                key={rule.id}
                className="p-4 border border-slate-200 rounded-lg bg-slate-50/50 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 font-bold text-slate-900">
                    <GitCommit className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{rule.profileName}</span>
                  </div>
                  <div className="font-mono tabular-nums text-slate-600">
                    Confianza {(rule.confidence * 100).toFixed(1)}% · {rule.samples} reg. ({rule.supportPct}%)
                  </div>
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">{rule.naturalLanguage}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Misclassified Sample Rows Inspection */}
      {model.misclassifiedSamples.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <h3 className="text-base font-bold text-slate-900">
            Muestra de Casos Mal Clasificados en Prueba
          </h3>
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="px-3 py-2 font-semibold text-slate-700">Registro #</th>
                  <th className="px-3 py-2 font-semibold text-slate-700">Clase Real</th>
                  <th className="px-3 py-2 font-semibold text-slate-700">Predicción</th>
                  <th className="px-3 py-2 font-semibold text-slate-700 text-right">Confianza</th>
                  <th className="px-3 py-2 font-semibold text-slate-700">Ruta de decisión aplicada</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {model.misclassifiedSamples.slice(0, 8).map((s) => (
                  <tr key={s.rowIndex}>
                    <td className="px-3 py-2 font-mono tabular-nums text-slate-600">#{s.rowIndex}</td>
                    <td className="px-3 py-2 font-semibold text-emerald-800">{s.actual}</td>
                    <td className="px-3 py-2 font-semibold text-red-700">{s.predicted}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">
                      {(s.confidence * 100).toFixed(0)}%
                    </td>
                    <td className="px-3 py-2 font-mono text-[11px] text-slate-600">
                      {s.ruleConditions.join(' → ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
