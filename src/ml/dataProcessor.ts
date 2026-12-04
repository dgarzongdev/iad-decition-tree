import * as XLSX from 'xlsx';
import type {
  CategoricalStats,
  ColumnProfile,
  DataRow,
  DataValue,
  NumericStats,
  VariableType,
} from './types';

const MISSING_TOKENS = new Set(['', 'na', 'n/a', 'null', 'none', 'nan', 'undefined', '-', '?']);

export function isMissingValue(v: DataValue | undefined): boolean {
  if (v === null || v === undefined) return true;
  if (typeof v === 'number') return Number.isNaN(v) || !Number.isFinite(v);
  if (typeof v === 'string') return MISSING_TOKENS.has(v.trim().toLowerCase());
  return false;
}

export function parseNumericValue(v: DataValue | undefined): number | null {
  if (isMissingValue(v)) return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'boolean') return v ? 1 : 0;
  const cleaned = String(v).trim().replace(/[$,%\s]/g, '').replace(/,/g, '');
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function detectDelimiter(text: string): string {
  const firstLines = text.split(/\r?\n/).slice(0, 5).join('\n');
  const candidates = [',', ';', '\t', '|'];
  let best = ',';
  let bestScore = -1;
  for (const delim of candidates) {
    const counts = text
      .split(/\r?\n/)
      .slice(0, 8)
      .filter((l) => l.trim().length > 0)
      .map((l) => l.split(delim).length);
    if (counts.length === 0) continue;
    const minC = Math.min(...counts);
    const maxC = Math.max(...counts);
    const consistency = minC === maxC && minC > 1 ? minC * 10 : minC;
    if (firstLines.includes(delim) && consistency > bestScore) {
      bestScore = consistency;
      best = delim;
    }
  }
  return best;
}

function parseDelimitedLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function normalizeCell(raw: unknown): DataValue {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
  if (typeof raw === 'boolean') return raw ? 'Sí' : 'No';
  const str = String(raw).trim();
  if (MISSING_TOKENS.has(str.toLowerCase())) return null;
  if (/^-?\d+(\.\d+)?$/.test(str)) {
    const num = Number(str);
    if (Number.isFinite(num)) return num;
  }
  return str;
}

export async function parseUploadedFile(file: File): Promise<{ rows: DataRow[]; columns: string[] }> {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';

  if (ext === 'xlsx' || ext === 'xls') {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array' });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      throw new Error('El archivo Excel no contiene hojas de cálculo.');
    }
    const sheet = workbook.Sheets[firstSheetName];
    const jsonRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: null });
    if (jsonRows.length === 0) {
      throw new Error('La hoja de cálculo está vacía.');
    }
    const columns = Object.keys(jsonRows[0]).map((c) => c.trim()).filter(Boolean);
    const rows: DataRow[] = jsonRows.map((r) => {
      const clean: DataRow = {};
      for (const col of columns) {
        clean[col] = normalizeCell(r[col]);
      }
      return clean;
    });
    return { rows, columns };
  }

  // CSV or TXT
  const text = await file.text();
  const lines = text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((l) => l.trim().length > 0);

  if (lines.length < 2) {
    throw new Error('El archivo debe incluir al menos una fila de encabezados y una fila de datos.');
  }

  const delimiter = detectDelimiter(lines.slice(0, 10).join('\n'));
  const headers = parseDelimitedLine(lines[0], delimiter).map((h, idx) => h || `col_${idx + 1}`);

  const rows: DataRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const values = parseDelimitedLine(lines[i], delimiter);
    if (values.every((v) => v === '')) continue;
    const row: DataRow = {};
    for (let j = 0; j < headers.length; j++) {
      row[headers[j]] = normalizeCell(values[j] ?? null);
    }
    rows.push(row);
  }

  if (rows.length === 0) {
    throw new Error('No se encontraron registros válidos en el archivo.');
  }

  return { rows, columns: headers };
}

export function inferColumnType(rows: DataRow[], colName: string): VariableType {
  const nonMissing = rows.map((r) => r[colName]).filter((v) => !isMissingValue(v));
  if (nonMissing.length === 0) return 'categorical';

  let numericCount = 0;
  for (const val of nonMissing) {
    if (typeof val === 'number' || (typeof val === 'string' && parseNumericValue(val) !== null)) {
      numericCount++;
    }
  }

  const uniqueVals = new Set(nonMissing.map((v) => String(v)));
  const numericRatio = numericCount / nonMissing.length;

  if (numericRatio >= 0.9) {
    // Low-cardinality integer codes like 1,2,3 or 0,1 could be factor if <= 5 unique values and named like level/tier/segment/target,
    // otherwise treat numeric with > 2 unique values as numeric, or <= 2 as numeric/factor.
    const allIntegers = nonMissing.every((v) => {
      const n = parseNumericValue(v);
      return n !== null && Number.isInteger(n);
    });
    if (allIntegers && uniqueVals.size <= 6 && nonMissing.length >= 25) {
      const lower = colName.toLowerCase();
      if (/(tier|nivel|grado|clase|segment|grupo|rating|calificacion|estrato|score_cat)/.test(lower)) {
        return 'factor';
      }
    }
    return 'numeric';
  }

  if (uniqueVals.size <= 12) {
    // Ordered/grouped discrete values with few categories are treated as factor or categorical
    return uniqueVals.size <= 6 ? 'factor' : 'categorical';
  }

  return 'categorical';
}

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

export function computeNumericStats(rows: DataRow[], colName: string): NumericStats {
  const vals: number[] = [];
  let missing = 0;
  for (const r of rows) {
    const n = parseNumericValue(r[colName]);
    if (n === null) {
      missing++;
    } else {
      vals.push(n);
    }
  }

  if (vals.length === 0) {
    return {
      count: 0,
      missing,
      mean: 0,
      median: 0,
      std: 0,
      variance: 0,
      min: 0,
      q1: 0,
      q3: 0,
      max: 0,
      iqr: 0,
      outliersCount: 0,
      histogram: [],
      boxplot: { min: 0, whiskerLow: 0, q1: 0, median: 0, q3: 0, whiskerHigh: 0, max: 0 },
    };
  }

  const sorted = [...vals].sort((a, b) => a - b);
  const n = sorted.length;
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  const mean = sum / n;
  const variance = n > 1 ? sorted.reduce((acc, v) => acc + (v - mean) ** 2, 0) / (n - 1) : 0;
  const std = Math.sqrt(variance);
  const min = sorted[0];
  const max = sorted[n - 1];
  const q1 = quantile(sorted, 0.25);
  const median = quantile(sorted, 0.5);
  const q3 = quantile(sorted, 0.75);
  const iqr = q3 - q1;

  const lowerFence = q1 - 1.5 * iqr;
  const upperFence = q3 + 1.5 * iqr;
  const inliers = sorted.filter((v) => v >= lowerFence && v <= upperFence);
  const whiskerLow = inliers.length > 0 ? inliers[0] : min;
  const whiskerHigh = inliers.length > 0 ? inliers[inliers.length - 1] : max;
  const outliersCount = sorted.length - inliers.length;

  // Histogram bins (8 to 12 bins)
  const binCount = Math.min(12, Math.max(5, Math.ceil(Math.log2(n) + 1)));
  const range = max - min;
  const histogram: NumericStats['histogram'] = [];

  if (range === 0) {
    histogram.push({
      bin: `${min.toFixed(2)}`,
      start: min,
      end: max,
      count: n,
      pct: 100,
    });
  } else {
    const step = range / binCount;
    const counts = new Array(binCount).fill(0);
    for (const v of sorted) {
      let idx = Math.floor((v - min) / step);
      if (idx >= binCount) idx = binCount - 1;
      if (idx < 0) idx = 0;
      counts[idx]++;
    }
    for (let i = 0; i < binCount; i++) {
      const start = min + i * step;
      const end = min + (i + 1) * step;
      const formatBound = (x: number) =>
        Math.abs(x) >= 1000 ? `${(x / 1000).toFixed(1)}k` : Number.isInteger(x) ? String(x) : x.toFixed(1);
      histogram.push({
        bin: `${formatBound(start)}–${formatBound(end)}`,
        start,
        end,
        count: counts[i],
        pct: Number(((counts[i] / n) * 100).toFixed(1)),
      });
    }
  }

  return {
    count: n,
    missing,
    mean,
    median,
    std,
    variance,
    min,
    q1,
    q3,
    max,
    iqr,
    outliersCount,
    histogram,
    boxplot: {
      min,
      whiskerLow,
      q1,
      median,
      q3,
      whiskerHigh,
      max,
    },
  };
}

export function computeCategoricalStats(rows: DataRow[], colName: string): CategoricalStats {
  const counts = new Map<string, number>();
  let missing = 0;
  let count = 0;

  for (const r of rows) {
    const v = r[colName];
    if (isMissingValue(v)) {
      missing++;
    } else {
      count++;
      const key = String(v).trim();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }

  const frequencies = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([value, c]) => ({
      value,
      count: c,
      pct: count > 0 ? Number(((c / count) * 100).toFixed(1)) : 0,
    }));

  return {
    count,
    missing,
    uniqueCount: frequencies.length,
    mode: frequencies[0]?.value ?? '—',
    frequencies,
  };
}

export function profileDataset(
  rows: DataRow[],
  columns: string[],
  typeOverrides: Record<string, VariableType> = {}
): {
  profiles: ColumnProfile[];
  duplicateCount: number;
  totalMissingCells: number;
} {
  // Count exact duplicate rows
  const seen = new Set<string>();
  let duplicateCount = 0;
  for (const r of rows) {
    const sig = columns.map((c) => String(r[c] ?? '__NULL__')).join('||');
    if (seen.has(sig)) {
      duplicateCount++;
    } else {
      seen.add(sig);
    }
  }

  let totalMissingCells = 0;
  const profiles: ColumnProfile[] = columns.map((col) => {
    const inferredType = inferColumnType(rows, col);
    const type = typeOverrides[col] ?? inferredType;

    let missingCount = 0;
    const uniqueSet = new Set<string>();
    const samples: string[] = [];

    for (const r of rows) {
      const v = r[col];
      if (isMissingValue(v)) {
        missingCount++;
      } else {
        const s = String(v);
        uniqueSet.add(s);
        if (samples.length < 4 && !samples.includes(s)) {
          samples.push(s);
        }
      }
    }

    totalMissingCells += missingCount;
    const nonMissingCount = rows.length - missingCount;
    const lower = col.toLowerCase();
    const isIdByName = /^(id|user_id|client_id|customer_id|registro_id|codigo|uuid|folio)$/.test(lower) || lower.endsWith('_id');
    const isAllUniqueText = type !== 'numeric' && nonMissingCount > 20 && uniqueSet.size / nonMissingCount > 0.92;
    const isPotentialId = isIdByName || isAllUniqueText;

    const profile: ColumnProfile = {
      name: col,
      label: col.replace(/_/g, ' '),
      type,
      inferredType,
      uniqueCount: uniqueSet.size,
      missingCount,
      missingPct: rows.length > 0 ? Number(((missingCount / rows.length) * 100).toFixed(1)) : 0,
      isPotentialId,
      sampleValues: samples,
    };

    if (type === 'numeric') {
      profile.numericStats = computeNumericStats(rows, col);
    } else {
      profile.categoricalStats = computeCategoricalStats(rows, col);
    }

    return profile;
  });

  return { profiles, duplicateCount, totalMissingCells };
}

export function suggestTargetHeuristic(profiles: ColumnProfile[]): {
  target: string;
  reason: string;
  problemType: 'binary' | 'multiclass';
  recommendedFeatures: string[];
} {
  const candidates = profiles.filter((p) => !p.isPotentialId);
  const targetPatterns =
    /(churn|abandono|baja|target|objetivo|outcome|clase|class|label|riesgo|risk|default|fraude|fraud|conversion|convierte|compra|purchase|aprobado|approved|status|estado|segmento|segment|retenido|retained|renueva|cancel)/i;

  let chosen =
    candidates.find(
      (p) =>
        (p.type === 'categorical' || p.type === 'factor') &&
        p.uniqueCount >= 2 &&
        p.uniqueCount <= 8 &&
        targetPatterns.test(p.name)
    ) ??
    candidates.find(
      (p) => (p.type === 'categorical' || p.type === 'factor') && p.uniqueCount >= 2 && p.uniqueCount <= 6
    ) ??
    candidates.find((p) => p.uniqueCount >= 2 && p.uniqueCount <= 10) ??
    candidates[candidates.length - 1] ??
    profiles[0];

  const problemType: 'binary' | 'multiclass' = chosen && chosen.uniqueCount <= 2 ? 'binary' : 'multiclass';
  const recommendedFeatures = profiles
    .filter((p) => p.name !== chosen?.name && !p.isPotentialId && p.uniqueCount > 1)
    .map((p) => p.name);

  return {
    target: chosen?.name ?? '',
    reason: chosen
      ? `Variable con ${chosen.uniqueCount} categorías válidas (${problemType === 'binary' ? 'clasificación binaria' : 'clasificación multiclase'}) y relevancia predictiva directa.`
      : 'No se detectó una variable objetivo clara.',
    problemType,
    recommendedFeatures,
  };
}

export function cleanDatasetRemoveDuplicates(rows: DataRow[], columns: string[]): DataRow[] {
  const seen = new Set<string>();
  const cleaned: DataRow[] = [];
  for (const r of rows) {
    const sig = columns.map((c) => String(r[c] ?? '__NULL__')).join('||');
    if (!seen.has(sig)) {
      seen.add(sig);
      cleaned.push(r);
    }
  }
  return cleaned;
}
