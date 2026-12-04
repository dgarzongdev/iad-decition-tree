import type { BusinessContext, DataRow, VariableType } from './types';

export interface SampleDatasetPreset {
  id: string;
  title: string;
  sector: string;
  description: string;
  suggestedTarget: string;
  businessContext: BusinessContext;
  typeOverrides: Record<string, VariableType>;
  rows: DataRow[];
}

function seededRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildTelecomChurnSample(): SampleDatasetPreset {
  const rng = seededRng(2026);
  const rows: DataRow[] = [];
  const contracts = ['Mensual', 'Anual', 'Bienal'];
  const plans = ['Básico', 'Profesional', 'Empresarial'];
  const channels = ['Web Directo', 'Ejecutivo Comercial', 'Partner'];

  for (let i = 1; i <= 420; i++) {
    const contract = contracts[Math.floor(rng() * contracts.length)];
    const plan = plans[Math.floor(rng() * plans.length)];
    const channel = channels[Math.floor(rng() * channels.length)];
    const tenureMonths =
      contract === 'Mensual'
        ? Math.max(1, Math.round(1 + rng() * 24))
        : Math.max(4, Math.round(10 + rng() * 48));
    const tickets =
      contract === 'Mensual' && tenureMonths < 10
        ? Math.floor(rng() * 7)
        : Math.floor(rng() * 4);
    const monthlySpend =
      plan === 'Básico'
        ? Math.round(29 + rng() * 25)
        : plan === 'Profesional'
          ? Math.round(65 + rng() * 45)
          : Math.round(140 + rng() * 90);
    const usageScore = Math.round(
      Math.min(100, Math.max(10, 72 - tickets * 7 + (contract !== 'Mensual' ? 12 : -5) + (rng() - 0.5) * 26))
    );
    const latePayments = rng() < (contract === 'Mensual' ? 0.35 : 0.12) ? Math.ceil(rng() * 3) : 0;

    // Ground-truth business mechanism with realistic noise
    let churnProb = 0.08;
    if (contract === 'Mensual') churnProb += 0.28;
    if (tickets >= 3) churnProb += 0.32;
    if (usageScore < 45) churnProb += 0.24;
    if (tenureMonths <= 6) churnProb += 0.15;
    if (latePayments >= 2) churnProb += 0.15;
    if (contract === 'Bienal' && usageScore > 60) churnProb -= 0.12;

    const churn = rng() < Math.min(0.94, Math.max(0.03, churnProb)) ? 'Abandona' : 'Permanece';

    rows.push({
      cliente_id: `CL-${1000 + i}`,
      antiguedad_meses: i % 37 === 0 ? null : tenureMonths,
      tipo_contrato: contract,
      plan_servicio: plan,
      canal_adquisicion: channel,
      gasto_mensual_usd: monthlySpend,
      tickets_soporte_90d: tickets,
      puntaje_uso_plataforma: usageScore,
      pagos_atrasados: latePayments,
      estado_abandono: churn,
    });
  }

  return {
    id: 'telecom_saas_churn',
    title: 'Retención y Abandono SaaS B2B',
    sector: 'Tecnología / SaaS',
    description: '420 cuentas empresariales con métricas de uso, soporte, contrato, pagos y deserción.',
    suggestedTarget: 'estado_abandono',
    businessContext: {
      company: 'NovaCloud Latam',
      sector: 'Software B2B / SaaS',
      problem: 'Aumento de cancelaciones en clientes de primer año con contratos flexibles.',
      objective: 'Identificar reglas tempranas de riesgo de abandono y diseñar campañas de retención.',
      variablesOfInterest: 'antiguedad_meses, tipo_contrato, tickets_soporte_90d, puntaje_uso_plataforma',
    },
    typeOverrides: {
      tipo_contrato: 'factor',
      plan_servicio: 'factor',
      canal_adquisicion: 'categorical',
      estado_abandono: 'factor',
    },
    rows,
  };
}

export function buildCreditRiskSample(): SampleDatasetPreset {
  const rng = seededRng(8842);
  const rows: DataRow[] = [];
  const purposes = ['Capital de Trabajo', 'Expansión', 'Equipamiento', 'Consolidación'];
  const regions = ['Centro', 'Norte', 'Sur', 'Metropolitana'];

  for (let i = 1; i <= 360; i++) {
    const income = Math.round(28000 + rng() * 145000);
    const debtRatio = Number((0.12 + rng() * 0.62).toFixed(2));
    const creditScore = Math.round(510 + rng() * 320);
    const yearsEmployed = Number((0.5 + rng() * 15).toFixed(1));
    const purpose = purposes[Math.floor(rng() * purposes.length)];
    const region = regions[Math.floor(rng() * regions.length)];
    const loanAmount = Math.round(5000 + rng() * 55000);

    let riskScore = 0;
    if (creditScore < 620) riskScore += 2.2;
    else if (creditScore < 700) riskScore += 0.9;
    if (debtRatio > 0.45) riskScore += 1.9;
    if (yearsEmployed < 2) riskScore += 0.8;
    if (loanAmount / Math.max(1, income) > 0.55) riskScore += 1.0;

    let riskClass = 'Bajo Riesgo';
    if (riskScore + (rng() - 0.5) * 0.9 >= 2.8) riskClass = 'Alto Riesgo';
    else if (riskScore + (rng() - 0.5) * 0.9 >= 1.3) riskClass = 'Riesgo Medio';

    rows.push({
      solicitud_id: `CR-${3000 + i}`,
      ingreso_anual_usd: income,
      ratio_deuda_ingreso: debtRatio,
      score_crediticio: i % 29 === 0 ? null : creditScore,
      antiguedad_laboral_anios: yearsEmployed,
      monto_solicitado_usd: loanAmount,
      proposito_credito: purpose,
      region_sucursal: region,
      nivel_riesgo: riskClass,
    });
  }

  return {
    id: 'credit_risk_multiclass',
    title: 'Evaluación de Riesgo Crediticio',
    sector: 'Banca y Finanzas',
    description: '360 solicitudes de crédito clasificadas en tres niveles de riesgo (multiclase).',
    suggestedTarget: 'nivel_riesgo',
    businessContext: {
      company: 'Financiera Horizonte',
      sector: 'Servicios Financieros',
      problem: 'Clasificar solicitantes en niveles de riesgo para optimizar tasas de aprobación.',
      objective: 'Construir reglas transparentes de originación crediticia auditables por el comité.',
      variablesOfInterest: 'score_crediticio, ratio_deuda_ingreso, ingreso_anual_usd, antiguedad_laboral_anios',
    },
    typeOverrides: {
      proposito_credito: 'categorical',
      region_sucursal: 'categorical',
      nivel_riesgo: 'factor',
    },
    rows,
  };
}

export const SAMPLE_DATASETS: SampleDatasetPreset[] = [
  buildTelecomChurnSample(),
  buildCreditRiskSample(),
];
