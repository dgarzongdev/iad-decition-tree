import {
  AlertCircle,
  Database,
  Download,
  FileSpreadsheet,
  Layers,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { exportDatasetToCSV, exportDatasetToExcel } from '../ml/exporters';
import { SAMPLE_DATASETS, type SampleDatasetPreset } from '../ml/sampleDatasets';
import { generateSyntheticDataset } from '../ml/syntheticGenerator';
import { PRESET_SCENARIOS } from '../ml/syntheticPresets';
import type { BusinessContext, DataRow, DatasetSummary, VariableType } from '../ml/types';
import { HelpTooltip } from './HelpTooltip';

interface DataWorkspaceProps {
  dataset: DatasetSummary | null;
  rows: DataRow[];
  columns: string[];
  onLoadDataset: (payload: {
    name: string;
    source: 'upload' | 'synthetic' | 'sample';
    rows: DataRow[];
    columns: string[];
    typeOverrides?: Record<string, VariableType>;
    businessContext?: BusinessContext;
    suggestedTarget?: string;
  }) => void;
  onUploadFile: (file: File) => Promise<void>;
  onRemoveDuplicates: () => void;
  onContinueToExplore: () => void;
}

export function DataWorkspace({
  dataset,
  rows,
  columns,
  onLoadDataset,
  onUploadFile,
  onRemoveDuplicates,
  onContinueToExplore,
}: DataWorkspaceProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [mode, setMode] = useState<'synthetic' | 'upload'>('synthetic');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Pre-established Scenarios & Cases
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>(PRESET_SCENARIOS[0].id);
  const selectedScenario =
    PRESET_SCENARIOS.find((s) => s.id === selectedScenarioId) ?? PRESET_SCENARIOS[0];

  const [selectedCaseId, setSelectedCaseId] = useState<string>(selectedScenario.cases[0].id);
  const selectedCase =
    selectedScenario.cases.find((c) => c.id === selectedCaseId) ?? selectedScenario.cases[0];

  const [company, setCompany] = useState(selectedCase.context.company);
  const [sector, setSector] = useState(selectedCase.context.sector);
  const [problem, setProblem] = useState(selectedCase.context.problem);
  const [objective, setObjective] = useState(selectedCase.context.objective);
  const [rowCount, setRowCount] = useState(selectedCase.defaultRowCount);
  const [seed, setSeed] = useState(selectedCase.defaultSeed);
  const [missingRate, setMissingRate] = useState(selectedCase.defaultMissingPct);

  // Explorer State
  const [showFullExplorer, setShowFullExplorer] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(0);
  const pageSize = 25;

  const applyCaseToForm = (scenarioId: string, caseId: string) => {
    const scen = PRESET_SCENARIOS.find((s) => s.id === scenarioId) ?? PRESET_SCENARIOS[0];
    const c = scen.cases.find((item) => item.id === caseId) ?? scen.cases[0];
    setSelectedScenarioId(scen.id);
    setSelectedCaseId(c.id);
    setCompany(c.context.company);
    setSector(c.context.sector);
    setProblem(c.context.problem);
    setObjective(c.context.objective);
    setRowCount(c.defaultRowCount);
    setSeed(c.defaultSeed);
    setMissingRate(c.defaultMissingPct);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setUploading(true);
    try {
      await onUploadFile(file);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Error al procesar el archivo.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleLoadSample = (preset: SampleDatasetPreset) => {
    const cols = Object.keys(preset.rows[0] ?? {});
    onLoadDataset({
      name: preset.title,
      source: 'sample',
      rows: preset.rows,
      columns: cols,
      typeOverrides: preset.typeOverrides,
      businessContext: preset.businessContext,
      suggestedTarget: preset.suggestedTarget,
    });
  };

  const handleGeneratePresetSynthetic = () => {
    const generated = generateSyntheticDataset(
      selectedCase.blueprint,
      rowCount,
      seed,
      missingRate / 100,
      selectedCase.noiseLevel
    );

    onLoadDataset({
      name: selectedCase.blueprint.datasetTitle,
      source: 'synthetic',
      rows: generated.rows,
      columns: generated.columns,
      typeOverrides: generated.typeOverrides,
      businessContext: {
        company,
        sector,
        problem,
        objective,
        variablesOfInterest: selectedCase.context.variablesOfInterest,
        scenarioSummary: selectedCase.blueprint.scenarioSummary,
      },
      suggestedTarget: selectedCase.blueprint.targetVariable.name,
    });
  };

  const filteredRows = useMemo(() => {
    if (!searchQuery.trim()) return rows;
    const q = searchQuery.toLowerCase();
    return rows.filter((r) =>
      columns.some((c) => {
        const val = r[c];
        return val !== null && val !== undefined && String(val).toLowerCase().includes(q);
      })
    );
  }, [rows, columns, searchQuery]);

  const previewRows = useMemo(() => rows.slice(0, 5), [rows]);
  const pagedRows = useMemo(() => {
    const start = page * pageSize;
    return filteredRows.slice(start, start + pageSize);
  }, [filteredRows, page]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));

  return (
    <div className="space-y-8">
      {/* Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            01. Origen de Datos y Escenarios Sintéticos Preestablecidos
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Selecciona un escenario empresarial con múltiples casos preconfigurados para generar datos sintéticos determinísticos o importa tus propios archivos (CSV, TXT, Excel).
          </p>
        </div>

        <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-lg shrink-0 self-start">
          <button
            type="button"
            onClick={() => setMode('synthetic')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'synthetic'
                ? 'bg-white text-[#0B1F3A] shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Escenarios Sintéticos
          </button>
          <button
            type="button"
            onClick={() => setMode('upload')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'upload'
                ? 'bg-white text-[#0B1F3A] shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Cargar Archivo / Ejemplos
          </button>
        </div>
      </div>

      {/* Mode A: Pre-established Multi-Case Synthetic Data Studio */}
      {mode === 'synthetic' && (
        <div className="space-y-6">
          {/* Scenario Selector Grid */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Escenarios Empresariales por Sector ({PRESET_SCENARIOS.length} sectores · {PRESET_SCENARIOS.reduce((acc, s) => acc + s.cases.length, 0)} casos)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Cada escenario incluye varios casos con distribuciones estadísticas y reglas de negocio calibradas.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {PRESET_SCENARIOS.map((scen) => {
                const isActive = scen.id === selectedScenario.id;
                return (
                  <button
                    key={scen.id}
                    type="button"
                    onClick={() => applyCaseToForm(scen.id, scen.cases[0].id)}
                    className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-sky-50/80 border-sky-600'
                        : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-sky-800">{scen.sector}</span>
                      <span className="font-mono tabular-nums text-slate-500">
                        {scen.cases.length} casos
                      </span>
                    </div>
                    <div className="text-sm font-bold text-slate-900 mt-1">{scen.title}</div>
                    <p className="text-xs text-slate-600 mt-1 line-clamp-2">{scen.summary}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Case Selector & Parameters */}
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Casos Disponibles en {selectedScenario.sector}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Elige uno de los casos del escenario y ajusta el volumen de registros o la semilla aleatoria.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {selectedScenario.cases.map((c) => {
                  const active = c.id === selectedCase.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => applyCaseToForm(selectedScenario.id, c.id)}
                      className={`p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                          : 'bg-slate-50 text-slate-800 border-slate-200 hover:border-sky-400'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-bold">
                        <Layers className="w-3.5 h-3.5 shrink-0" />
                        <span>{c.label}</span>
                      </div>
                      <p
                        className={`text-xs mt-1.5 leading-relaxed ${
                          active ? 'text-slate-200' : 'text-slate-600'
                        }`}
                      >
                        {c.description}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Empresa del estudio
                  </label>
                  <input
                    type="text"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Sector Económico
                  </label>
                  <input
                    type="text"
                    value={sector}
                    onChange={(e) => setSector(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Problema y Objetivo del Caso
                </label>
                <textarea
                  rows={2}
                  value={problem}
                  onChange={(e) => setProblem(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>

              <div className="grid grid-cols-3 gap-4 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    N.º de registros
                    <HelpTooltip
                      title="Tamaño de muestra"
                      text="Cantidad de filas sintéticas a generar de forma determinística (entre 50 y 5,000 registros)."
                    />
                  </label>
                  <input
                    type="number"
                    min={50}
                    max={5000}
                    step={50}
                    value={rowCount}
                    onChange={(e) => setRowCount(Number(e.target.value) || 300)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Semilla aleatoria
                  </label>
                  <input
                    type="number"
                    value={seed}
                    onChange={(e) => setSeed(Number(e.target.value) || 42)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    % Faltantes simulados
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={15}
                    value={missingRate}
                    onChange={(e) =>
                      setMissingRate(Math.max(0, Math.min(15, Number(e.target.value) || 0)))
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleGeneratePresetSynthetic}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0B1F3A] hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Database className="w-4 h-4 text-sky-300" />
                  Generar dataset sintético ({rowCount} reg.)
                </button>
              </div>
            </div>

            {/* Right Panel: Pre-established Schema Preview */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h3 className="text-base font-bold text-slate-900">
                Estructura del Caso Seleccionado
              </h3>

              <div className="p-3.5 bg-sky-50/70 border border-sky-200 rounded-lg">
                <div className="text-xs font-semibold text-sky-900">
                  {selectedCase.blueprint.targetVariable.problemType === 'binary'
                    ? 'Clasificación binaria'
                    : 'Clasificación multiclase'}
                  {' · '}
                  {selectedCase.blueprint.features.length + 1} variables
                </div>
                <p className="text-xs text-slate-700 mt-1 leading-relaxed">
                  {selectedCase.blueprint.scenarioSummary}
                </p>
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-700 mb-1.5">
                  Variable dependiente preestablecida
                </div>
                <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-lg">
                  <div className="font-mono text-xs font-semibold text-emerald-900">
                    {selectedCase.blueprint.targetVariable.name}
                  </div>
                  <div className="text-xs text-emerald-800 mt-0.5">
                    Clases:{' '}
                    {selectedCase.blueprint.targetVariable.classes.map((c) => c.name).join(' · ')}
                  </div>
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-700 mb-1.5">
                  Variables independientes ({selectedCase.blueprint.features.length})
                </div>
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg max-h-64 overflow-y-auto">
                  {selectedCase.blueprint.features.map((f) => (
                    <div key={f.name} className="px-3 py-2 flex items-start justify-between gap-3">
                      <div>
                        <div className="font-mono text-xs font-semibold text-slate-800">
                          {f.name}
                        </div>
                        <div className="text-xs text-slate-500">{f.description}</div>
                      </div>
                      <span className="text-xs font-mono text-sky-700 shrink-0">{f.type}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Mode B: File Upload & Sample Presets */}
      {mode === 'upload' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">Importar Archivo Local</h3>
            <p className="text-xs text-slate-600">
              Admite archivos <span className="font-mono font-semibold">.CSV</span>,{' '}
              <span className="font-mono font-semibold">.TXT</span> (delimitados por coma, punto y coma o tabulador) y{' '}
              <span className="font-mono font-semibold">.XLSX / .XLS</span>.
            </p>

            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-slate-300 hover:border-sky-500 bg-slate-50/70 hover:bg-sky-50/40 rounded-xl p-8 text-center transition-colors cursor-pointer"
            >
              <Upload className="w-8 h-8 text-sky-700 mx-auto mb-3" />
              <div className="text-sm font-semibold text-slate-800">
                {uploading ? 'Procesando archivo...' : 'Haz clic para seleccionar un archivo'}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                Se detectan encabezados, tipos numéricos/categóricos y valores faltantes automáticamente
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.txt,.xlsx,.xls"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            {uploadError && (
              <div className="flex items-start gap-2.5 p-3.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                <span>{uploadError}</span>
              </div>
            )}
          </div>

          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              Datasets de Demostración Listos para Probar
            </h3>
            <p className="text-xs text-slate-600">
              Carga un archivo de muestra con registros reales de negocio en un clic.
            </p>
            <div className="space-y-3">
              {SAMPLE_DATASETS.map((preset) => (
                <div
                  key={preset.id}
                  className="p-4 border border-slate-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-sky-300 transition-colors"
                >
                  <div>
                    <div className="text-xs text-sky-700 font-semibold">{preset.sector}</div>
                    <div className="text-sm font-bold text-slate-900 mt-0.5">{preset.title}</div>
                    <p className="text-xs text-slate-600 mt-1">{preset.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleLoadSample(preset)}
                    className="px-4 py-2 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Cargar dataset
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Active Dataset Preview & Full Explorer */}
      {dataset && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span>Dataset activo</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{dataset.rowCount} filas</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{dataset.columnCount} columnas</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{dataset.totalMissingCells} faltantes</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{dataset.duplicateCount} duplicados</span>
              </div>
              <h3 className="text-lg font-bold text-slate-900 mt-1">{dataset.name}</h3>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {dataset.duplicateCount > 0 && (
                <button
                  type="button"
                  onClick={onRemoveDuplicates}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Eliminar {dataset.duplicateCount} duplicados
                </button>
              )}
              <button
                type="button"
                onClick={() => exportDatasetToCSV(rows, columns, dataset.name)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Descargar CSV
              </button>
              <button
                type="button"
                onClick={() => exportDatasetToExcel(rows, columns, dataset.name)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Descargar Excel
              </button>
              <button
                type="button"
                onClick={onContinueToExplore}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Explorar variables
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
              <button
                type="button"
                onClick={() => setShowFullExplorer(false)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  !showFullExplorer ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Primeros 5 registros
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowFullExplorer(true);
                  setPage(0);
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  showFullExplorer ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Explorador completo ({rows.length})
              </button>
            </div>

            {showFullExplorer && (
              <div className="relative w-full sm:w-72">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setPage(0);
                  }}
                  placeholder="Filtrar registros..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>
            )}
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="px-3 py-2.5 font-mono text-slate-500 font-semibold whitespace-nowrap">#</th>
                  {columns.map((col) => (
                    <th key={col} className="px-3 py-2.5 font-semibold text-slate-800 whitespace-nowrap">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(showFullExplorer ? pagedRows : previewRows).map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-sky-50/40 transition-colors">
                    <td className="px-3 py-2 font-mono tabular-nums text-slate-400">
                      {(showFullExplorer ? page * pageSize : 0) + rIdx + 1}
                    </td>
                    {columns.map((col) => {
                      const val = row[col];
                      const isMissing = val === null || val === undefined || val === '';
                      return (
                        <td
                          key={col}
                          className={`px-3 py-2 whitespace-nowrap ${
                            typeof val === 'number' ? 'font-mono tabular-nums text-slate-800' : 'text-slate-700'
                          }`}
                        >
                          {isMissing ? (
                            <span className="text-amber-700 italic">Faltante</span>
                          ) : (
                            String(val)
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {showFullExplorer && (
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span>
                Mostrando {pagedRows.length} de {filteredRows.length} registros filtrados
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="px-3 py-1.5 border border-slate-200 rounded-md disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
                >
                  Anterior
                </button>
                <span className="font-mono tabular-nums">
                  Página {page + 1} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page + 1 >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                  className="px-3 py-1.5 border border-slate-200 rounded-md disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
                >
                  Siguiente
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
