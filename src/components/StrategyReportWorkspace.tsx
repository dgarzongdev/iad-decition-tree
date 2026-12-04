import {
  Download,
  FileSpreadsheet,
  FileText,
  RefreshCw,
  Scale,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  exportExecutiveReportCSV,
  exportExecutiveReportExcel,
  exportExecutiveReportPDF,
} from '../ml/exporters';
import { generateDeterministicInsights } from '../ml/insightsEngine';
import type {
  BusinessContext,
  DatasetSummary,
  ExecutiveInsights,
  TrainedModelResult,
} from '../ml/types';

interface StrategyReportWorkspaceProps {
  dataset: DatasetSummary;
  model: TrainedModelResult;
  insights: ExecutiveInsights | null;
  onUpdateInsights: (insights: ExecutiveInsights) => void;
  onUpdateBusinessContext: (ctx: BusinessContext) => void;
  treeSvgRef: React.RefObject<SVGSVGElement | null>;
}

const PERSPECTIVE_LABELS: Record<string, string> = {
  all: 'Todas las perspectivas',
  marketing: 'Marketing',
  estrategia: 'Estrategia',
  comunicacion: 'Comunicación',
  segmentacion: 'Segmentación',
};

export function StrategyReportWorkspace({
  dataset,
  model,
  insights,
  onUpdateInsights,
  onUpdateBusinessContext,
  treeSvgRef,
}: StrategyReportWorkspaceProps) {
  const [perspectiveFilter, setPerspectiveFilter] = useState<string>('all');

  const ctx: BusinessContext = useMemo(
    () =>
      dataset.businessContext ?? {
        company: dataset.name,
        sector: 'Analítica Empresarial',
        problem: `Comprender y predecir los factores determinantes de ${model.targetColumn}.`,
        objective: 'Transformar las reglas del árbol de decisión en decisiones operativas y comerciales.',
        variablesOfInterest: model.featureColumns.slice(0, 5).join(', '),
      },
    [dataset.businessContext, dataset.name, model.targetColumn, model.featureColumns]
  );

  // Automatically compute deterministic insights from real model outputs if not yet generated
  useEffect(() => {
    if (!insights) {
      onUpdateInsights(generateDeterministicInsights(dataset, model, ctx));
    }
  }, [insights, dataset, model, ctx, onUpdateInsights]);

  const activeInsights = useMemo(
    () => insights ?? generateDeterministicInsights(dataset, model, ctx),
    [insights, dataset, model, ctx]
  );

  const handleRecalculateInsights = () => {
    onUpdateInsights(generateDeterministicInsights(dataset, model, ctx));
  };

  const filteredRecs = activeInsights.recomendaciones.filter(
    (r) => perspectiveFilter === 'all' || r.perspectiva === perspectiveFilter
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            06. Aplicación Empresarial e Informe Ejecutivo
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Recomendaciones determinísticas generadas a partir de las métricas reales, reglas e importancia de variables del árbol de decisión.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleRecalculateInsights}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0B1F3A] hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-sky-300" />
            Actualizar con contexto
          </button>

          <button
            type="button"
            onClick={() =>
              exportExecutiveReportPDF(dataset, model, activeInsights, treeSvgRef.current)
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            Exportar PDF
          </button>

          <button
            type="button"
            onClick={() => exportExecutiveReportExcel(dataset, model, activeInsights)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Excel
          </button>

          <button
            type="button"
            onClick={() => exportExecutiveReportCSV(dataset, model, activeInsights)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
        </div>
      </div>

      {/* Business Context Summary */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h3 className="text-sm font-bold text-slate-900">Contexto de Negocio del Informe</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Empresa</label>
            <input
              type="text"
              value={ctx.company}
              onChange={(e) => onUpdateBusinessContext({ ...ctx, company: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Sector</label>
            <input
              type="text"
              value={ctx.sector}
              onChange={(e) => onUpdateBusinessContext({ ...ctx, sector: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Objetivo</label>
            <input
              type="text"
              value={ctx.objective}
              onChange={(e) => onUpdateBusinessContext({ ...ctx, objective: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
          </div>
        </div>
      </div>

      <div className="space-y-8">
        {/* Executive Summary */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
          <div className="text-xs font-semibold text-sky-800">Resumen Ejecutivo del Modelo</div>
          <p className="text-sm text-slate-800 leading-relaxed">{activeInsights.resumenEjecutivo}</p>
        </div>

        {/* 4-Perspective Recommendations */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h3 className="text-base font-bold text-slate-900">
              Recomendaciones por Perspectiva Empresarial
            </h3>
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start">
              {Object.entries(PERSPECTIVE_LABELS).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPerspectiveFilter(key)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    perspectiveFilter === key
                      ? 'bg-white text-[#0B1F3A] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {filteredRecs.map((rec, idx) => (
              <div
                key={idx}
                className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="text-xs text-sky-800 font-semibold">
                    {PERSPECTIVE_LABELS[rec.perspectiva] ?? rec.perspectiva}
                  </div>
                  <h4 className="text-base font-bold text-slate-900">{rec.titulo}</h4>

                  <div className="space-y-2.5 text-xs leading-relaxed">
                    <div>
                      <span className="font-semibold text-slate-900">Hallazgo: </span>
                      <span className="text-slate-700">{rec.hallazgo}</span>
                    </div>
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                      <span className="font-semibold text-slate-900">Evidencia estadística: </span>
                      <span className="font-mono text-slate-800">{rec.evidenciaEstadistica}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-900">Interpretación empresarial: </span>
                      <span className="text-slate-700">{rec.interpretacionEmpresarial}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-emerald-800">Acción sugerida: </span>
                      <span className="text-slate-800">{rec.accionSugerida}</span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 text-xs">
                  <span className="text-slate-500 font-medium">KPI de seguimiento: </span>
                  <span className="font-semibold text-slate-900">{rec.kpiSeguimiento}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Correlation vs Prediction vs Causality */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Scale className="w-4 h-4 text-sky-700" />
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Distinción Metodológica: Correlación, Predicción y Causalidad
              </h3>
              <p className="text-xs text-slate-500">
                Los árboles de decisión identifican poder predictivo y segmentación condicional, no causalidad directa sin validación experimental.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="px-3 py-2.5 font-semibold text-slate-700">Variable</th>
                  <th className="px-3 py-2.5 font-semibold text-slate-700">Naturaleza del Vínculo</th>
                  <th className="px-3 py-2.5 font-semibold text-slate-700">Relación Observada y Explicación</th>
                  <th className="px-3 py-2.5 font-semibold text-slate-700">Validación Recomendada</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeInsights.analisisCausalidad.map((c, idx) => (
                  <tr key={idx}>
                    <td className="px-3 py-3 font-mono font-semibold text-slate-900 whitespace-nowrap">
                      {c.variable}
                    </td>
                    <td className="px-3 py-3 font-semibold text-sky-800 whitespace-nowrap">
                      {c.clasificacion}
                    </td>
                    <td className="px-3 py-3 text-slate-700 space-y-1">
                      <div className="font-medium text-slate-900">{c.relacionObservada}</div>
                      <div>{c.explicacion}</div>
                    </td>
                    <td className="px-3 py-3 text-slate-700">{c.validacionRecomendada}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {activeInsights.advertenciasMetodologicas.length > 0 && (
            <div className="pt-2 space-y-1 text-xs text-slate-600">
              <div className="font-semibold text-slate-800">Notas metodológicas del estudio:</div>
              <ul className="list-disc pl-5 space-y-0.5">
                {activeInsights.advertenciasMetodologicas.map((a, i) => (
                  <li key={i}>{a}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
