import { AlertTriangle, BarChart3, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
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
import { formatNumber } from '../ml/metrics';
import type { ColumnProfile, DatasetSummary, NumericStats, VariableType } from '../ml/types';
import { HelpTooltip } from './HelpTooltip';

interface ExplorationWorkspaceProps {
  dataset: DatasetSummary;
  onChangeColumnType: (columnName: string, newType: VariableType) => void;
  onRemoveDuplicates: () => void;
  onContinueToTarget: () => void;
}

function BoxplotVisual({ stats, title }: { stats: NumericStats; title: string }) {
  const { min, whiskerLow, q1, median, q3, whiskerHigh, max } = stats.boxplot;
  const span = max - min || 1;
  const toPct = (v: number) => 8 + ((v - min) / span) * 84;

  const pMin = toPct(min);
  const pWLow = toPct(whiskerLow);
  const pQ1 = toPct(q1);
  const pMed = toPct(median);
  const pQ3 = toPct(q3);
  const pWHigh = toPct(whiskerHigh);
  const pMax = toPct(max);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs text-slate-600">
        <span className="font-semibold text-slate-800">Diagrama de Caja (Boxplot · {title})</span>
        <span className="font-mono tabular-nums text-slate-500">
          IQR: {formatNumber(stats.iqr)} · Atípicos: {stats.outliersCount}
        </span>
      </div>

      <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
        <svg viewBox="0 0 400 105" className="w-full h-28 overflow-visible" role="img" aria-label={`Boxplot de ${title}`}>
          {/* Baseline axis */}
          <line x1="32" y1="76" x2="368" y2="76" stroke="#cbd5e1" strokeWidth="1" />

          {/* Min & Max extreme markers if outside whiskers */}
          {min < whiskerLow && (
            <circle cx={pMin * 4} cy="42" r="3" fill="#d97706" />
          )}
          {max > whiskerHigh && (
            <circle cx={pMax * 4} cy="42" r="3" fill="#d97706" />
          )}

          {/* Left whisker */}
          <line x1={pWLow * 4} y1="42" x2={pQ1 * 4} y2="42" stroke="#0f172a" strokeWidth="2" />
          <line x1={pWLow * 4} y1="30" x2={pWLow * 4} y2="54" stroke="#0f172a" strokeWidth="2" />

          {/* Right whisker */}
          <line x1={pQ3 * 4} y1="42" x2={pWHigh * 4} y2="42" stroke="#0f172a" strokeWidth="2" />
          <line x1={pWHigh * 4} y1="30" x2={pWHigh * 4} y2="54" stroke="#0f172a" strokeWidth="2" />

          {/* IQR Box */}
          <rect
            x={pQ1 * 4}
            y="22"
            width={Math.max(4, (pQ3 - pQ1) * 4)}
            height="40"
            rx="4"
            fill="#bae6fd"
            stroke="#0284c7"
            strokeWidth="2"
          />

          {/* Median line */}
          <line x1={pMed * 4} y1="22" x2={pMed * 4} y2="62" stroke="#0b1f3a" strokeWidth="3" />

          {/* Labels */}
          <text x={pMin * 4} y="94" textAnchor="middle" className="fill-slate-500 text-[10px] font-mono">
            Mín {formatNumber(min)}
          </text>
          <text x={pMed * 4} y="14" textAnchor="middle" className="fill-[#0b1f3a] text-[10px] font-mono font-semibold">
            Med {formatNumber(median)}
          </text>
          <text x={pMax * 4} y="94" textAnchor="middle" className="fill-slate-500 text-[10px] font-mono">
            Máx {formatNumber(max)}
          </text>
        </svg>

        <div className="grid grid-cols-5 gap-2 pt-2 border-t border-slate-200 text-center text-xs">
          <div>
            <div className="text-slate-500">Mínimo</div>
            <div className="font-mono tabular-nums font-semibold text-slate-900">{formatNumber(min)}</div>
          </div>
          <div>
            <div className="text-slate-500">Q1 (25%)</div>
            <div className="font-mono tabular-nums font-semibold text-slate-900">{formatNumber(q1)}</div>
          </div>
          <div>
            <div className="text-slate-500">Mediana</div>
            <div className="font-mono tabular-nums font-semibold text-sky-800">{formatNumber(median)}</div>
          </div>
          <div>
            <div className="text-slate-500">Q3 (75%)</div>
            <div className="font-mono tabular-nums font-semibold text-slate-900">{formatNumber(q3)}</div>
          </div>
          <div>
            <div className="text-slate-500">Máximo</div>
            <div className="font-mono tabular-nums font-semibold text-slate-900">{formatNumber(max)}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ExplorationWorkspace({
  dataset,
  onChangeColumnType,
  onRemoveDuplicates,
  onContinueToTarget,
}: ExplorationWorkspaceProps) {
  const [selectedColName, setSelectedColName] = useState<string>(dataset.columns[0]?.name ?? '');

  useEffect(() => {
    if (!dataset.columns.some((c) => c.name === selectedColName)) {
      setSelectedColName(dataset.columns[0]?.name ?? '');
    }
  }, [dataset.columns, selectedColName]);

  const selectedCol: ColumnProfile | undefined =
    dataset.columns.find((c) => c.name === selectedColName) ?? dataset.columns[0];

  const numericCols = dataset.columns.filter((c) => c.type === 'numeric');
  const categoricalCols = dataset.columns.filter((c) => c.type !== 'numeric');

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            02. Exploración Estadística y Preparación de Variables
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Audita la calidad de los datos, ajusta manualmente el tipo de cada variable y analiza distribuciones numéricas y categóricas.
          </p>
        </div>

        <button
          type="button"
          onClick={onContinueToTarget}
          className="px-4 py-2.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start cursor-pointer"
        >
          Seleccionar variable objetivo
        </button>
      </div>

      {/* KPI Quality Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500 font-medium">Total de registros</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {dataset.rowCount.toLocaleString('es-ES')}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {numericCols.length} numéricas · {categoricalCols.length} categóricas/factor
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500 font-medium">
            Celdas faltantes
            <HelpTooltip
              title="Valores faltantes"
              text="Durante el entrenamiento, los valores faltantes se imputan usando exclusivamente la mediana o moda calculada sobre el conjunto de entrenamiento para evitar fuga de información."
            />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {dataset.totalMissingCells.toLocaleString('es-ES')}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {((dataset.totalMissingCells / Math.max(1, dataset.rowCount * dataset.columnCount)) * 100).toFixed(2)}% del total de celdas
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500 font-medium">Filas duplicadas exactas</div>
          <div className="flex items-baseline justify-between gap-2 mt-1">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {dataset.duplicateCount}
            </span>
            {dataset.duplicateCount > 0 && (
              <button
                type="button"
                onClick={onRemoveDuplicates}
                className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 hover:text-amber-900 underline cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                Limpiar
              </button>
            )}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {dataset.duplicateCount === 0 ? 'Sin duplicados detectados' : 'Recomendado eliminar antes de dividir'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500 font-medium">Columnas tipo ID detectadas</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {dataset.columns.filter((c) => c.isPotentialId).length}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Excluidas por defecto para evitar sobreajuste
          </div>
        </div>
      </div>

      {/* Variable Type Configuration & Descriptive Stats Table */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Diccionario de Variables y Estadísticas Descriptivas
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Haz clic en cualquier fila para inspeccionar su histograma, boxplot o distribución de frecuencias. Puedes reclasificar el tipo manualmente.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="px-3 py-2.5 font-semibold text-slate-700">Variable</th>
                <th className="px-3 py-2.5 font-semibold text-slate-700">
                  Tipo
                  <HelpTooltip
                    title="Tipos de variable"
                    text="Numérica: valores continuos o discretos cuantitativos. Categórica: etiquetas nominales. Factor: categorías discretas ordenadas o niveles clave."
                  />
                </th>
                <th className="px-3 py-2.5 font-semibold text-slate-700 text-right">Únicos</th>
                <th className="px-3 py-2.5 font-semibold text-slate-700 text-right">Faltantes</th>
                <th className="px-3 py-2.5 font-semibold text-slate-700 text-right">Media / Moda</th>
                <th className="px-3 py-2.5 font-semibold text-slate-700 text-right">Mediana</th>
                <th className="px-3 py-2.5 font-semibold text-slate-700 text-right">Desv. Est.</th>
                <th className="px-3 py-2.5 font-semibold text-slate-700 text-right">Varianza</th>
                <th className="px-3 py-2.5 font-semibold text-slate-700 text-right">Mín / Máx</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {dataset.columns.map((col) => {
                const isSelected = col.name === selectedCol?.name;
                return (
                  <tr
                    key={col.name}
                    onClick={() => setSelectedColName(col.name)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-sky-50/90' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="px-3 py-2.5 font-medium text-slate-900 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="font-mono">{col.name}</span>
                        {col.isPotentialId && (
                          <span
                            title="Posible identificador único"
                            className="inline-flex items-center gap-1 text-[11px] text-amber-700"
                          >
                            <AlertTriangle className="w-3 h-3" />
                            ID
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      <select
                        aria-label={`Tipo de ${col.name}`}
                        value={col.type}
                        onChange={(e) => onChangeColumnType(col.name, e.target.value as VariableType)}
                        className="text-xs border border-slate-300 rounded px-2 py-1 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-600"
                      >
                        <option value="numeric">Numérica</option>
                        <option value="categorical">Categórica</option>
                        <option value="factor">Factor</option>
                      </select>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                      {col.uniqueCount}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                      {col.missingCount} ({col.missingPct}%)
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-800">
                      {col.numericStats
                        ? formatNumber(col.numericStats.mean)
                        : col.categoricalStats?.mode ?? '—'}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                      {col.numericStats ? formatNumber(col.numericStats.median) : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                      {col.numericStats ? formatNumber(col.numericStats.std) : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                      {col.numericStats ? formatNumber(col.numericStats.variance) : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {col.numericStats
                        ? `${formatNumber(col.numericStats.min)} / ${formatNumber(col.numericStats.max)}`
                        : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Interactive Distribution Visuals for Selected Column */}
      {selectedCol && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <BarChart3 className="w-5 h-5 text-sky-700" />
              <div>
                <h3 className="text-base font-bold text-slate-900 font-mono">{selectedCol.name}</h3>
                <p className="text-xs text-slate-500">
                  Tipo: {selectedCol.type} · Valores únicos: {selectedCol.uniqueCount} · Faltantes: {selectedCol.missingCount}
                </p>
              </div>
            </div>

            <select
              aria-label="Seleccionar variable para graficar"
              value={selectedCol.name}
              onChange={(e) => setSelectedColName(e.target.value)}
              className="text-xs border border-slate-300 rounded-lg px-3 py-2 bg-slate-50 text-slate-800"
            >
              {dataset.columns.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name} ({c.type})
                </option>
              ))}
            </select>
          </div>

          {selectedCol.type === 'numeric' && selectedCol.numericStats ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 space-y-3">
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span className="font-semibold text-slate-800">Histograma de Distribución</span>
                  <span className="font-mono tabular-nums">
                    Media: {formatNumber(selectedCol.numericStats.mean)} · DE: {formatNumber(selectedCol.numericStats.std)}
                  </span>
                </div>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={selectedCol.numericStats.histogram}
                      margin={{ top: 8, right: 12, left: 0, bottom: 20 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis
                        dataKey="bin"
                        tick={{ fontSize: 10, fill: '#475569' }}
                        angle={-20}
                        textAnchor="end"
                        height={45}
                      />
                      <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                      <Tooltip
                        formatter={(value: unknown) => [`${value} registros`, 'Frecuencia']}
                        contentStyle={{ fontSize: 12, borderRadius: 8, borderColor: '#cbd5e1' }}
                      />
                      <Bar dataKey="count" fill="#0284c7" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="lg:col-span-5">
                <BoxplotVisual stats={selectedCol.numericStats} title={selectedCol.name} />
              </div>
            </div>
          ) : selectedCol.categoricalStats ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 space-y-3">
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span className="font-semibold text-slate-800">Gráfico de Frecuencias por Categoría</span>
                  <span>Moda: {selectedCol.categoricalStats.mode}</span>
                </div>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={selectedCol.categoricalStats.frequencies.slice(0, 12)}
                      layout="vertical"
                      margin={{ top: 6, right: 20, left: 10, bottom: 6 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                      <XAxis type="number" tick={{ fontSize: 11, fill: '#475569' }} />
                      <YAxis
                        type="category"
                        dataKey="value"
                        width={110}
                        tick={{ fontSize: 11, fill: '#0f172a' }}
                      />
                      <Tooltip
                        formatter={(value: unknown) => [`${value} registros`, 'Frecuencia']}
                        contentStyle={{ fontSize: 12, borderRadius: 8, borderColor: '#cbd5e1' }}
                      />
                      <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                        {selectedCol.categoricalStats.frequencies.slice(0, 12).map((_, i) => (
                          <Cell key={i} fill={i === 0 ? '#0b1f3a' : i === 1 ? '#0284c7' : '#38bdf8'} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="lg:col-span-5 border border-slate-200 rounded-lg overflow-hidden">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200">
                      <th className="px-3 py-2 font-semibold text-slate-700">Categoría</th>
                      <th className="px-3 py-2 font-semibold text-slate-700 text-right">Registros</th>
                      <th className="px-3 py-2 font-semibold text-slate-700 text-right">%</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedCol.categoricalStats.frequencies.slice(0, 10).map((f) => (
                      <tr key={f.value}>
                        <td className="px-3 py-2 font-medium text-slate-800">{f.value}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-700">{f.count}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-700">{f.pct}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
