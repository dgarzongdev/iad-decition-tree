import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import type {
  DataRow,
  DatasetSummary,
  ExecutiveInsights,
  TrainedModelResult,
} from './types';

export function exportDatasetToCSV(rows: DataRow[], columns: string[], filename: string) {
  const escapeCsv = (val: unknown) => {
    if (val === null || val === undefined) return '';
    const str = String(val);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const header = columns.map(escapeCsv).join(',');
  const body = rows.map((r) => columns.map((c) => escapeCsv(r[c])).join(',')).join('\n');
  const csv = `\uFEFF${header}\n${body}`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, filename.endsWith('.csv') ? filename : `${filename}.csv`);
}

export function exportDatasetToExcel(rows: DataRow[], columns: string[], filename: string) {
  const orderedRows = rows.map((r) => {
    const out: Record<string, unknown> = {};
    for (const c of columns) out[c] = r[c] ?? '';
    return out;
  });
  const ws = XLSX.utils.json_to_sheet(orderedRows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Dataset');
  XLSX.writeFile(wb, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}

export function exportExecutiveReportCSV(
  dataset: DatasetSummary,
  model: TrainedModelResult,
  insights: ExecutiveInsights | null
) {
  const lines: string[] = [];
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;

  lines.push(['Sección', 'Campo', 'Valor', 'Detalle'].map(esc).join(','));
  lines.push(['Negocio', 'Dataset', dataset.name, `${dataset.rowCount} registros x ${dataset.columnCount} variables`].map(esc).join(','));
  if (dataset.businessContext) {
    lines.push(['Negocio', 'Empresa / Sector', `${dataset.businessContext.company} (${dataset.businessContext.sector})`, dataset.businessContext.problem].map(esc).join(','));
    lines.push(['Negocio', 'Objetivo', dataset.businessContext.objective, ''].map(esc).join(','));
  }

  lines.push(['Modelo', 'Nombre', model.name, `Criterio: ${model.hyperparameters.criterion}, Profundidad: ${model.actualMaxDepth}, Hojas: ${model.leafCount}`].map(esc).join(','));
  lines.push(['Métricas Prueba', 'Accuracy', `${(model.testMetrics.accuracy * 100).toFixed(2)}%`, `Entrenamiento: ${(model.trainMetrics.accuracy * 100).toFixed(2)}%`].map(esc).join(','));
  lines.push(['Métricas Prueba', 'Balanced Accuracy', `${(model.testMetrics.balancedAccuracy * 100).toFixed(2)}%`, `Diagnóstico: ${model.fitDiagnostic.label}`].map(esc).join(','));
  lines.push(['Métricas Prueba', 'Precision Macro', `${(model.testMetrics.precisionMacro * 100).toFixed(2)}%`, ''].map(esc).join(','));
  lines.push(['Métricas Prueba', 'Recall Macro', `${(model.testMetrics.recallMacro * 100).toFixed(2)}%`, ''].map(esc).join(','));
  lines.push(['Métricas Prueba', 'F1-Score Macro', `${(model.testMetrics.f1Macro * 100).toFixed(2)}%`, ''].map(esc).join(','));
  lines.push(['Métricas Prueba', 'Especificidad Macro', `${(model.testMetrics.specificityMacro * 100).toFixed(2)}%`, ''].map(esc).join(','));

  for (const fi of model.featureImportances) {
    lines.push(['Importancia Variable', fi.feature, `${fi.importancePct.toFixed(1)}%`, `${fi.splitsCount} divisiones`].map(esc).join(','));
  }

  for (const rule of model.rules) {
    lines.push(['Regla de Decisión', rule.profileName, `Confianza ${(rule.confidence * 100).toFixed(1)}% (${rule.samples} reg.)`, rule.naturalLanguage].map(esc).join(','));
  }

  if (insights) {
    lines.push(['Resumen Ejecutivo', 'Síntesis', insights.resumenEjecutivo, ''].map(esc).join(','));
    for (const rec of insights.recomendaciones) {
      lines.push([`Insight - ${rec.perspectiva}`, rec.titulo, rec.hallazgo, `Evidencia: ${rec.evidenciaEstadistica} | Acción: ${rec.accionSugerida} | KPI: ${rec.kpiSeguimiento}`].map(esc).join(','));
    }
  }

  const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, `informe_ejecutivo_${sanitizeFileName(dataset.name)}.csv`);
}

export function exportExecutiveReportExcel(
  dataset: DatasetSummary,
  model: TrainedModelResult,
  insights: ExecutiveInsights | null
) {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Resumen & Métricas
  const summaryRows = [
    { Sección: 'Dataset', Indicador: 'Nombre', Valor: dataset.name },
    { Sección: 'Dataset', Indicador: 'Registros / Columnas', Valor: `${dataset.rowCount} / ${dataset.columnCount}` },
    { Sección: 'Dataset', Indicador: 'Duplicados / Faltantes', Valor: `${dataset.duplicateCount} / ${dataset.totalMissingCells}` },
    { Sección: 'Contexto', Indicador: 'Empresa y Sector', Valor: dataset.businessContext ? `${dataset.businessContext.company} · ${dataset.businessContext.sector}` : 'No especificado' },
    { Sección: 'Contexto', Indicador: 'Problema de Negocio', Valor: dataset.businessContext?.problem ?? 'Análisis predictivo general' },
    { Sección: 'Modelo', Indicador: 'Configuración', Valor: `${model.hyperparameters.criterion.toUpperCase()} | Profundidad máx ${model.hyperparameters.maxDepth} | Split ${Math.round(model.hyperparameters.trainRatio * 100)}/${Math.round((1 - model.hyperparameters.trainRatio) * 100)}` },
    { Sección: 'Modelo', Indicador: 'Diagnóstico de Ajuste', Valor: model.fitDiagnostic.label },
    { Sección: 'Prueba', Indicador: 'Accuracy', Valor: `${(model.testMetrics.accuracy * 100).toFixed(2)}%` },
    { Sección: 'Prueba', Indicador: 'Balanced Accuracy', Valor: `${(model.testMetrics.balancedAccuracy * 100).toFixed(2)}%` },
    { Sección: 'Prueba', Indicador: 'Precision Macro', Valor: `${(model.testMetrics.precisionMacro * 100).toFixed(2)}%` },
    { Sección: 'Prueba', Indicador: 'Recall Macro', Valor: `${(model.testMetrics.recallMacro * 100).toFixed(2)}%` },
    { Sección: 'Prueba', Indicador: 'F1-Score Macro', Valor: `${(model.testMetrics.f1Macro * 100).toFixed(2)}%` },
    { Sección: 'Prueba', Indicador: 'Especificidad Macro', Valor: `${(model.testMetrics.specificityMacro * 100).toFixed(2)}%` },
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), 'Resumen Ejecutivo');

  // Sheet 2: Estadísticas Descriptivas
  const varRows = dataset.columns.map((c) => ({
    Variable: c.name,
    Tipo: c.type,
    Únicos: c.uniqueCount,
    Faltantes: c.missingCount,
    Media: c.numericStats ? Number(c.numericStats.mean.toFixed(2)) : '—',
    Mediana: c.numericStats ? Number(c.numericStats.median.toFixed(2)) : '—',
    DesvEst: c.numericStats ? Number(c.numericStats.std.toFixed(2)) : '—',
    Mínimo: c.numericStats ? Number(c.numericStats.min.toFixed(2)) : '—',
    Máximo: c.numericStats ? Number(c.numericStats.max.toFixed(2)) : '—',
    Moda: c.categoricalStats ? c.categoricalStats.mode : '—',
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(varRows), 'Variables y Estadísticas');

  // Sheet 3: Matriz de Confusión y Métricas por Clase
  const cmRows = model.testMetrics.labels.map((actual, rIdx) => {
    const row: Record<string, string | number> = { 'Real \\ Predicho': actual };
    model.testMetrics.labels.forEach((pred, cIdx) => {
      row[pred] = model.testMetrics.confusionMatrix[rIdx][cIdx];
    });
    return row;
  });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(cmRows), 'Matriz de Confusión');

  const classRows = model.testMetrics.perClass.map((pc) => ({
    Clase: pc.label,
    Soporte: pc.support,
    Precision: `${(pc.precision * 100).toFixed(1)}%`,
    Recall: `${(pc.recall * 100).toFixed(1)}%`,
    F1_Score: `${(pc.f1 * 100).toFixed(1)}%`,
    Especificidad: `${(pc.specificity * 100).toFixed(1)}%`,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(classRows), 'Métricas por Clase');

  // Sheet 4: Reglas e Importancia
  const ruleRows = model.rules.map((r) => ({
    ID: r.id,
    Perfil: r.profileName,
    Clase_Predicha: r.predictedClass,
    Registros: r.samples,
    Soporte_Pct: `${r.supportPct}%`,
    Confianza: `${(r.confidence * 100).toFixed(1)}%`,
    Regla: r.naturalLanguage,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(ruleRows), 'Reglas del Árbol');

  // Sheet 5: Insights Empresariales
  if (insights) {
    const recRows = insights.recomendaciones.map((r) => ({
      Perspectiva: r.perspectiva.toUpperCase(),
      Título: r.titulo,
      Hallazgo: r.hallazgo,
      Evidencia_Estadística: r.evidenciaEstadistica,
      Interpretación_Empresarial: r.interpretacionEmpresarial,
      Acción_Sugerida: r.accionSugerida,
      KPI_Seguimiento: r.kpiSeguimiento,
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(recRows), 'Insights y KPIs');
  }

  XLSX.writeFile(wb, `informe_ejecutivo_${sanitizeFileName(dataset.name)}.xlsx`);
}

export function exportExecutiveReportPDF(
  dataset: DatasetSummary,
  model: TrainedModelResult,
  insights: ExecutiveInsights | null,
  treeSvgElement?: SVGSVGElement | null
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header Banner
  doc.setFillColor(11, 31, 58); // Deep Navy
  doc.rect(0, 0, pageWidth, 32, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.text('Decision Tree Analytics Studio', 14, 14);
  doc.setFontSize(10);
  doc.setTextColor(186, 230, 253);
  doc.text(`Informe Ejecutivo de Analítica Predictiva · ${dataset.name}`, 14, 22);
  doc.setFontSize(8.5);
  doc.text(`Generado: ${new Date().toLocaleDateString('es-ES')} · Objetivo: ${model.targetColumn}`, 14, 28);

  let y = 40;
  doc.setTextColor(15, 23, 42);

  // Business context
  doc.setFontSize(12);
  doc.text('1. Contexto Empresarial y Dataset', 14, y);
  y += 6;
  doc.setFontSize(9.5);
  const ctxLines = [
    `Dataset: ${dataset.name} (${dataset.rowCount} registros, ${dataset.columnCount} variables, ${dataset.duplicateCount} duplicados, ${dataset.totalMissingCells} celdas faltantes).`,
    dataset.businessContext?.company
      ? `Empresa / Sector: ${dataset.businessContext.company} (${dataset.businessContext.sector})`
      : 'Empresa / Sector: Análisis general',
    dataset.businessContext?.problem ? `Problema: ${dataset.businessContext.problem}` : '',
    dataset.businessContext?.objective ? `Objetivo: ${dataset.businessContext.objective}` : '',
  ].filter(Boolean);

  for (const line of ctxLines) {
    const wrapped = doc.splitTextToSize(line, pageWidth - 28);
    doc.text(wrapped, 14, y);
    y += wrapped.length * 4.5 + 1;
  }

  y += 3;
  doc.setFontSize(12);
  doc.text('2. Configuración y Desempeño del Modelo', 14, y);
  y += 4;

  autoTable(doc, {
    startY: y,
    head: [['Indicador', 'Entrenamiento', 'Prueba (Test)', 'Observación']],
    body: [
      ['Accuracy', `${(model.trainMetrics.accuracy * 100).toFixed(1)}%`, `${(model.testMetrics.accuracy * 100).toFixed(1)}%`, model.fitDiagnostic.label],
      ['Balanced Accuracy', `${(model.trainMetrics.balancedAccuracy * 100).toFixed(1)}%`, `${(model.testMetrics.balancedAccuracy * 100).toFixed(1)}%`, `Split ${Math.round(model.hyperparameters.trainRatio * 100)}/${Math.round((1 - model.hyperparameters.trainRatio) * 100)}`],
      ['Precision Macro', `${(model.trainMetrics.precisionMacro * 100).toFixed(1)}%`, `${(model.testMetrics.precisionMacro * 100).toFixed(1)}%`, `Criterio ${model.hyperparameters.criterion.toUpperCase()}`],
      ['Recall Macro', `${(model.trainMetrics.recallMacro * 100).toFixed(1)}%`, `${(model.testMetrics.recallMacro * 100).toFixed(1)}%`, `Profundidad real: ${model.actualMaxDepth}`],
      ['F1-Score Macro', `${(model.trainMetrics.f1Macro * 100).toFixed(1)}%`, `${(model.testMetrics.f1Macro * 100).toFixed(1)}%`, `Hojas: ${model.leafCount} / Nodos: ${model.nodeCount}`],
      ['Especificidad Macro', `${(model.trainMetrics.specificityMacro * 100).toFixed(1)}%`, `${(model.testMetrics.specificityMacro * 100).toFixed(1)}%`, `Poda alpha: ${model.hyperparameters.ccpAlpha}`],
    ],
    theme: 'grid',
    headStyles: { fillColor: [11, 31, 58], fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5 },
    margin: { left: 14, right: 14 },
  });

  // @ts-expect-error jspdf-autotable attaches lastAutoTable
  y = (doc.lastAutoTable?.finalY ?? y + 40) + 8;

  // Confusion Matrix
  if (y > 235) {
    doc.addPage();
    y = 18;
  }
  doc.setFontSize(12);
  doc.text('3. Matriz de Confusión y Desempeño por Clase (Prueba)', 14, y);
  y += 4;

  autoTable(doc, {
    startY: y,
    head: [['Real \\ Predicho', ...model.testMetrics.labels]],
    body: model.testMetrics.labels.map((lbl, r) => [
      lbl,
      ...model.testMetrics.confusionMatrix[r].map((v) => String(v)),
    ]),
    theme: 'grid',
    headStyles: { fillColor: [29, 78, 216], fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5 },
    margin: { left: 14, right: 14 },
  });

  // @ts-expect-error jspdf-autotable attaches lastAutoTable
  y = (doc.lastAutoTable?.finalY ?? y + 30) + 8;

  // Top Decision Rules
  if (y > 230) {
    doc.addPage();
    y = 18;
  }
  doc.setFontSize(12);
  doc.text('4. Reglas Principales del Árbol de Decisión', 14, y);
  y += 4;

  autoTable(doc, {
    startY: y,
    head: [['Perfil', 'Clase', 'Soporte', 'Confianza', 'Regla Interpretada']],
    body: model.rules.slice(0, 8).map((r) => [
      r.id,
      r.predictedClass,
      `${r.samples} (${r.supportPct}%)`,
      `${(r.confidence * 100).toFixed(1)}%`,
      r.naturalLanguage,
    ]),
    theme: 'striped',
    headStyles: { fillColor: [11, 31, 58], fontSize: 8 },
    bodyStyles: { fontSize: 7.5 },
    columnStyles: { 4: { cellWidth: 85 } },
    margin: { left: 14, right: 14 },
  });

  // @ts-expect-error jspdf-autotable attaches lastAutoTable
  y = (doc.lastAutoTable?.finalY ?? y + 40) + 8;

  // Insights
  if (insights) {
    doc.addPage();
    y = 18;
    doc.setFontSize(12);
    doc.text('5. Insights Estratégicos y Recomendaciones por Perspectiva', 14, y);
    y += 6;
    doc.setFontSize(9);
    const execLines = doc.splitTextToSize(insights.resumenEjecutivo, pageWidth - 28);
    doc.text(execLines, 14, y);
    y += execLines.length * 4.5 + 4;

    autoTable(doc, {
      startY: y,
      head: [['Perspectiva', 'Hallazgo y Evidencia', 'Acción Sugerida', 'KPI']],
      body: insights.recomendaciones.map((rec) => [
        `${rec.perspectiva.toUpperCase()}\n${rec.titulo}`,
        `${rec.hallazgo}\n(${rec.evidenciaEstadistica})`,
        rec.accionSugerida,
        rec.kpiSeguimiento,
      ]),
      theme: 'grid',
      headStyles: { fillColor: [5, 150, 105], fontSize: 8 },
      bodyStyles: { fontSize: 7.5 },
      margin: { left: 14, right: 14 },
    });
  }

  // Optional SVG tree snapshot note
  if (treeSvgElement) {
    // Keep export reliable without canvas tainting
  }

  doc.save(`informe_ejecutivo_${sanitizeFileName(dataset.name)}.pdf`);
}

function sanitizeFileName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'estudio';
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
