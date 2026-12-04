import type { SyntheticBlueprint } from './syntheticGenerator';
import type { BusinessContext } from './types';

export interface ScenarioCaseVariant {
  id: string;
  label: string;
  description: string;
  defaultRowCount: number;
  defaultSeed: number;
  defaultMissingPct: number;
  noiseLevel: number;
  blueprint: SyntheticBlueprint;
  context: BusinessContext;
}

export interface PresetBusinessScenario {
  id: string;
  sector: string;
  title: string;
  summary: string;
  cases: ScenarioCaseVariant[];
}

export const PRESET_SCENARIOS: PresetBusinessScenario[] = [
  {
    id: 'retail_ecommerce',
    sector: 'Comercio Electrónico y Retail',
    title: 'Conversión, Recompra y Fidelización',
    summary:
      'Escenarios orientados a explicar por qué los clientes vuelven a comprar o abandonan tras campañas promocionales.',
    cases: [
      {
        id: 'retail_recompra_base',
        label: 'Caso 1 · Recompra a 60 días (Equilibrado)',
        description:
          'Clientes nuevos tras su primera compra en tienda online. Evalúa frecuencia, ticket, tiempos de entrega y canal.',
        defaultRowCount: 500,
        defaultSeed: 42,
        defaultMissingPct: 2,
        noiseLevel: 0.75,
        context: {
          company: 'Andes Market Digital',
          sector: 'Comercio Electrónico',
          problem:
            'Baja recompra en clientes captados durante campañas de descuento frente a canales orgánicos.',
          objective:
            'Predecir qué clientes realizarán una segunda compra en 60 días y definir reglas de activación comercial.',
          variablesOfInterest:
            'visitas_web_30d, ticket_promedio_usd, tiempo_entrega_dias, descuento_aplicado_pct, canal_trafico',
          scenarioSummary:
            'Clasificación binaria sobre 8 variables comerciales y operativas de comercio electrónico.',
        },
        blueprint: {
          datasetTitle: 'Andes Market · Recompra E-Commerce',
          scenarioSummary:
            'Modelo de recompra a 60 días influido por recurrencia web, cumplimiento logístico, ticket y canal de adquisición.',
          targetVariable: {
            name: 'recompra_60d',
            label: 'Recompra en 60 días',
            type: 'factor',
            problemType: 'binary',
            classes: [
              { name: 'Recompra', baseWeight: 0.44, description: 'Realiza segunda compra en 60 días' },
              { name: 'No Recompra', baseWeight: 0.56, description: 'Sin nueva compra en el periodo' },
            ],
          },
          features: [
            { name: 'edad_cliente', label: 'Edad', type: 'numeric', description: 'Edad del comprador en años', min: 18, max: 72, mean: 35, std: 10 },
            { name: 'ticket_promedio_usd', label: 'Ticket promedio (USD)', type: 'numeric', description: 'Valor medio del primer pedido', min: 15, max: 420, mean: 95, std: 58 },
            { name: 'visitas_web_30d', label: 'Visitas web (30 días)', type: 'numeric', description: 'Sesiones registradas en el último mes', min: 1, max: 28, mean: 8, std: 5 },
            { name: 'tiempo_entrega_dias', label: 'Tiempo de entrega (días)', type: 'numeric', description: 'Días desde compra hasta recepción', min: 1, max: 14, mean: 4.5, std: 2.5, decimals: 1 },
            { name: 'descuento_aplicado_pct', label: 'Descuento aplicado (%)', type: 'numeric', description: 'Porcentaje promocional utilizado', min: 0, max: 50, mean: 16, std: 12 },
            { name: 'canal_trafico', label: 'Canal de adquisición', type: 'categorical', description: 'Origen de la sesión', categories: [{ value: 'Orgánico', weight: 0.34 }, { value: 'Email CRM', weight: 0.24 }, { value: 'Redes Pagas', weight: 0.28 }, { value: 'Afiliados', weight: 0.14 }] },
            { name: 'categoria_favorita', label: 'Categoría principal', type: 'categorical', description: 'Línea de producto adquirida', categories: [{ value: 'Tecnología', weight: 0.3 }, { value: 'Hogar', weight: 0.3 }, { value: 'Moda', weight: 0.25 }, { value: 'Deporte', weight: 0.15 }] },
            { name: 'programa_puntos', label: 'Inscrito en puntos', type: 'factor', description: 'Adhesión al club de beneficios', categories: [{ value: 'Sí', weight: 0.42 }, { value: 'No', weight: 0.58 }] },
          ],
          effects: [
            { feature: 'visitas_web_30d', operator: '>=', thresholdNumber: 9, targetClass: 'Recompra', weightDelta: 1.9 },
            { feature: 'tiempo_entrega_dias', operator: '>=', thresholdNumber: 7, targetClass: 'No Recompra', weightDelta: 1.75 },
            { feature: 'programa_puntos', operator: '==', thresholdValues: ['Sí'], targetClass: 'Recompra', weightDelta: 1.2 },
            { feature: 'canal_trafico', operator: 'in', thresholdValues: ['Redes Pagas', 'Afiliados'], targetClass: 'No Recompra', weightDelta: 0.85 },
            { feature: 'descuento_aplicado_pct', operator: '>=', thresholdNumber: 30, targetClass: 'No Recompra', weightDelta: 1.1 },
            { feature: 'ticket_promedio_usd', operator: '>=', thresholdNumber: 120, targetClass: 'Recompra', weightDelta: 0.9 },
          ],
        },
      },
      {
        id: 'retail_segmento_valor',
        label: 'Caso 2 · Nivel de Valor del Cliente (Multiclase)',
        description:
          'Segmentación predictiva en 3 niveles (Ocasional, Frecuente, VIP) para asignar presupuesto de fidelización.',
        defaultRowCount: 600,
        defaultSeed: 108,
        defaultMissingPct: 2,
        noiseLevel: 0.7,
        context: {
          company: 'Andes Market Digital',
          sector: 'Comercio Electrónico',
          problem: 'Asignación uniforme de cupones sin distinguir clientes con potencial VIP frente a compradores ocasionales.',
          objective: 'Clasificar el nivel de valor anual del cliente para diferenciar beneficios y mensajes.',
          variablesOfInterest: 'compras_12m, gasto_acumulado_usd, tasa_apertura_email, devoluciones_12m, antiguedad_meses',
          scenarioSummary: 'Clasificación multiclase en 3 segmentos de valor comercial.',
        },
        blueprint: {
          datasetTitle: 'Andes Market · Segmentación de Valor (Multiclase)',
          scenarioSummary: 'Predicción de nivel de valor (Ocasional, Frecuente, VIP) según historial de compra e interacción.',
          targetVariable: {
            name: 'nivel_cliente',
            label: 'Nivel de valor',
            type: 'factor',
            problemType: 'multiclass',
            classes: [
              { name: 'Ocasional', baseWeight: 0.45, description: 'Baja recurrencia y gasto limitado' },
              { name: 'Frecuente', baseWeight: 0.35, description: 'Compra periódica estable' },
              { name: 'VIP', baseWeight: 0.2, description: 'Alto volumen y recurrencia' },
            ],
          },
          features: [
            { name: 'compras_12m', label: 'Compras (12 meses)', type: 'numeric', description: 'Número de pedidos anuales', min: 1, max: 24, mean: 6, std: 4.5 },
            { name: 'gasto_acumulado_usd', label: 'Gasto anual (USD)', type: 'numeric', description: 'Facturación acumulada en 12 meses', min: 40, max: 3500, mean: 680, std: 520 },
            { name: 'antiguedad_meses', label: 'Antigüedad (meses)', type: 'numeric', description: 'Meses desde el registro', min: 1, max: 60, mean: 22, std: 14 },
            { name: 'tasa_apertura_email', label: 'Apertura Email (%)', type: 'numeric', description: 'Engagement con campañas', min: 0, max: 95, mean: 34, std: 20 },
            { name: 'devoluciones_12m', label: 'Devoluciones (12m)', type: 'numeric', description: 'Cantidad de órdenes devueltas', min: 0, max: 6, mean: 1, std: 1.1 },
            { name: 'metodo_pago', label: 'Método de pago', type: 'categorical', description: 'Medio predominante', categories: [{ value: 'Tarjeta Crédito', weight: 0.48 }, { value: 'Débito', weight: 0.32 }, { value: 'Billetera Digital', weight: 0.2 }] },
            { name: 'categoria_preferida', label: 'Categoría', type: 'categorical', description: 'Línea principal', categories: [{ value: 'Electrónica', weight: 0.32 }, { value: 'Moda', weight: 0.36 }, { value: 'Supermercado', weight: 0.32 }] },
          ],
          effects: [
            { feature: 'gasto_acumulado_usd', operator: '>=', thresholdNumber: 1100, targetClass: 'VIP', weightDelta: 2.3 },
            { feature: 'compras_12m', operator: '>=', thresholdNumber: 10, targetClass: 'VIP', weightDelta: 1.6 },
            { feature: 'compras_12m', operator: '<=', thresholdNumber: 3, targetClass: 'Ocasional', weightDelta: 2.1 },
            { feature: 'gasto_acumulado_usd', operator: '<=', thresholdNumber: 320, targetClass: 'Ocasional', weightDelta: 1.7 },
            { feature: 'tasa_apertura_email', operator: '>=', thresholdNumber: 40, targetClass: 'Frecuente', weightDelta: 1.3 },
            { feature: 'devoluciones_12m', operator: '>=', thresholdNumber: 3, targetClass: 'Ocasional', weightDelta: 1.1 },
          ],
        },
      },
    ],
  },
  {
    id: 'saas_b2b',
    sector: 'Software B2B y Telecomunicaciones',
    title: 'Retención y Abandono de Cuentas (Churn)',
    summary:
      'Modelos de alerta temprana para detectar cancelación de suscripciones según uso, soporte y facturación.',
    cases: [
      {
        id: 'saas_churn_estandar',
        label: 'Caso 1 · Cartera B2B Estándar (Binaria)',
        description:
          'Cuentas corporativas activas con métricas de adopción de plataforma, tickets de soporte y modalidad contractual.',
        defaultRowCount: 450,
        defaultSeed: 2026,
        defaultMissingPct: 2,
        noiseLevel: 0.8,
        context: {
          company: 'NovaCloud Latam',
          sector: 'Software B2B / SaaS',
          problem: 'Aumento de cancelaciones durante los primeros 9 meses en planes mensuales con alta carga de tickets.',
          objective: 'Predecir riesgo de abandono y priorizar intervenciones del equipo de Customer Success.',
          variablesOfInterest: 'puntaje_uso_plataforma, tickets_soporte_90d, tipo_contrato, antiguedad_meses, pagos_atrasados',
          scenarioSummary: 'Clasificación binaria (Abandona vs Permanece) con foco en adopción y fricción de soporte.',
        },
        blueprint: {
          datasetTitle: 'NovaCloud · Churn B2B Estándar',
          scenarioSummary: 'Abandono de suscripciones explicado por contratos mensuales, baja adopción y picos de soporte.',
          targetVariable: {
            name: 'estado_abandono',
            label: 'Estado de abandono',
            type: 'factor',
            problemType: 'binary',
            classes: [
              { name: 'Permanece', baseWeight: 0.65, description: 'Renueva o mantiene suscripción activa' },
              { name: 'Abandona', baseWeight: 0.35, description: 'Cancela el servicio' },
            ],
          },
          features: [
            { name: 'antiguedad_meses', label: 'Antigüedad (meses)', type: 'numeric', description: 'Meses como cliente activo', min: 1, max: 60, mean: 19, std: 13 },
            { name: 'gasto_mensual_usd', label: 'MRR (USD)', type: 'numeric', description: 'Ingreso mensual recurrente', min: 29, max: 450, mean: 115, std: 72 },
            { name: 'tickets_soporte_90d', label: 'Tickets soporte (90d)', type: 'numeric', description: 'Incidencias reportadas en 3 meses', min: 0, max: 10, mean: 2.3, std: 2.1 },
            { name: 'puntaje_uso_plataforma', label: 'Uso plataforma (0-100)', type: 'numeric', description: 'Índice de adopción de funcionalidades', min: 5, max: 100, mean: 62, std: 21 },
            { name: 'pagos_atrasados', label: 'Pagos atrasados', type: 'numeric', description: 'Facturas vencidas en el último año', min: 0, max: 5, mean: 0.7, std: 1.0 },
            { name: 'tipo_contrato', label: 'Tipo de contrato', type: 'factor', description: 'Ciclo de facturación', categories: [{ value: 'Mensual', weight: 0.46 }, { value: 'Anual', weight: 0.36 }, { value: 'Bienal', weight: 0.18 }] },
            { name: 'plan_servicio', label: 'Plan', type: 'factor', description: 'Nivel contratado', categories: [{ value: 'Básico', weight: 0.38 }, { value: 'Profesional', weight: 0.42 }, { value: 'Empresarial', weight: 0.2 }] },
            { name: 'canal_adquisicion', label: 'Canal', type: 'categorical', description: 'Origen comercial', categories: [{ value: 'Web Directo', weight: 0.45 }, { value: 'Ejecutivo Comercial', weight: 0.35 }, { value: 'Partner', weight: 0.2 }] },
          ],
          effects: [
            { feature: 'tickets_soporte_90d', operator: '>=', thresholdNumber: 4, targetClass: 'Abandona', weightDelta: 2.0 },
            { feature: 'puntaje_uso_plataforma', operator: '<=', thresholdNumber: 45, targetClass: 'Abandona', weightDelta: 1.8 },
            { feature: 'tipo_contrato', operator: '==', thresholdValues: ['Mensual'], targetClass: 'Abandona', weightDelta: 1.35 },
            { feature: 'pagos_atrasados', operator: '>=', thresholdNumber: 2, targetClass: 'Abandona', weightDelta: 1.25 },
            { feature: 'antiguedad_meses', operator: '>=', thresholdNumber: 24, targetClass: 'Permanece', weightDelta: 1.4 },
            { feature: 'tipo_contrato', operator: 'in', thresholdValues: ['Anual', 'Bienal'], targetClass: 'Permanece', weightDelta: 1.1 },
          ],
        },
      },
      {
        id: 'saas_churn_desbalanceado',
        label: 'Caso 2 · Cuentas Enterprise (Desbalanceado 18% Churn)',
        description:
          'Caso exigente con menor proporción de cancelaciones donde Balanced Accuracy y Recall son clave.',
        defaultRowCount: 550,
        defaultSeed: 904,
        defaultMissingPct: 3,
        noiseLevel: 0.7,
        context: {
          company: 'NovaCloud Enterprise',
          sector: 'Software B2B / SaaS',
          problem: 'Baja tasa base de abandono en grandes cuentas, pero cada pérdida tiene alto impacto en ingresos anuales.',
          objective: 'Maximizar la detección (Recall) de cuentas en riesgo sin generar falsas alarmas excesivas.',
          variablesOfInterest: 'puntaje_uso_plataforma, nps_ultimo_trimestre, usuarios_activos_pct, tickets_criticos',
          scenarioSummary: 'Escenario desbalanceado ideal para comparar Accuracy frente a Balanced Accuracy y F1.',
        },
        blueprint: {
          datasetTitle: 'NovaCloud · Enterprise Desbalanceado',
          scenarioSummary: 'Detección de minoría crítica (18% abandono) en cuentas corporativas de alto ticket.',
          targetVariable: {
            name: 'estado_abandono',
            label: 'Estado de cuenta',
            type: 'factor',
            problemType: 'binary',
            classes: [
              { name: 'Permanece', baseWeight: 0.82, description: 'Cuenta renovada' },
              { name: 'Abandona', baseWeight: 0.18, description: 'Pérdida de cuenta Enterprise' },
            ],
          },
          features: [
            { name: 'usuarios_activos_pct', label: 'Licencias activas (%)', type: 'numeric', description: 'Porcentaje de asientos en uso', min: 10, max: 100, mean: 68, std: 20 },
            { name: 'tickets_criticos', label: 'Incidentes críticos', type: 'numeric', description: 'Caídas o bloqueos severos (90d)', min: 0, max: 6, mean: 0.9, std: 1.2 },
            { name: 'nps_ultimo_trimestre', label: 'NPS (0-10)', type: 'numeric', description: 'Encuesta de recomendación ejecutiva', min: 1, max: 10, mean: 7.2, std: 2.0, decimals: 1 },
            { name: 'dias_hasta_renovacion', label: 'Días a renovación', type: 'numeric', description: 'Ventana restante del contrato', min: 10, max: 360, mean: 150, std: 90 },
            { name: 'reuniones_qbr', label: 'Revisiones QBR/año', type: 'numeric', description: 'Sesiones ejecutivas completadas', min: 0, max: 4, mean: 2.1, std: 1.1 },
            { name: 'integraciones_activas', label: 'Integraciones API', type: 'factor', description: 'Nivel de acoplamiento técnico', categories: [{ value: 'Ninguna', weight: 0.25 }, { value: 'Básica', weight: 0.45 }, { value: 'Profunda', weight: 0.3 }] },
            { name: 'sponsor_ejecutivo', label: 'Sponsor activo', type: 'factor', description: 'Continuidad del campeón interno', categories: [{ value: 'Activo', weight: 0.72 }, { value: 'Rotó / Vacante', weight: 0.28 }] },
          ],
          effects: [
            { feature: 'tickets_criticos', operator: '>=', thresholdNumber: 2, targetClass: 'Abandona', weightDelta: 2.2 },
            { feature: 'usuarios_activos_pct', operator: '<=', thresholdNumber: 45, targetClass: 'Abandona', weightDelta: 1.9 },
            { feature: 'sponsor_ejecutivo', operator: '==', thresholdValues: ['Rotó / Vacante'], targetClass: 'Abandona', weightDelta: 1.8 },
            { feature: 'nps_ultimo_trimestre', operator: '<=', thresholdNumber: 5, targetClass: 'Abandona', weightDelta: 1.5 },
            { feature: 'integraciones_activas', operator: '==', thresholdValues: ['Profunda'], targetClass: 'Permanece', weightDelta: 1.6 },
          ],
        },
      },
    ],
  },
  {
    id: 'finance_credit',
    sector: 'Banca y Servicios Financieros',
    title: 'Originación y Riesgo Crediticio',
    summary:
      'Evaluación de solicitudes de crédito para clasificar perfiles de riesgo y reglas de aprobación auditable.',
    cases: [
      {
        id: 'credit_multiclass',
        label: 'Caso 1 · Clasificación de Riesgo en 3 Niveles',
        description:
          'Solicitudes PYME y consumo evaluadas por score, endeudamiento, ingresos y antigüedad laboral.',
        defaultRowCount: 480,
        defaultSeed: 8842,
        defaultMissingPct: 2,
        noiseLevel: 0.65,
        context: {
          company: 'Financiera Horizonte',
          sector: 'Servicios Financieros',
          problem: 'Necesidad de reglas transparentes de originación que distingan riesgo medio de alto riesgo.',
          objective: 'Clasificar solicitantes en Bajo Riesgo, Riesgo Medio y Alto Riesgo con métricas auditables.',
          variablesOfInterest: 'score_crediticio, ratio_deuda_ingreso, ingreso_anual_usd, antiguedad_laboral_anios',
          scenarioSummary: 'Problema multiclase (3 niveles de riesgo) basado en solvencia y capacidad de pago.',
        },
        blueprint: {
          datasetTitle: 'Financiera Horizonte · Riesgo Crediticio',
          scenarioSummary: 'Clasificación de riesgo crediticio en tres categorías para comité de aprobación.',
          targetVariable: {
            name: 'nivel_riesgo',
            label: 'Nivel de riesgo',
            type: 'factor',
            problemType: 'multiclass',
            classes: [
              { name: 'Bajo Riesgo', baseWeight: 0.42, description: 'Aprobación estándar preferencial' },
              { name: 'Riesgo Medio', baseWeight: 0.34, description: 'Requiere garantías o ajuste de tasa' },
              { name: 'Alto Riesgo', baseWeight: 0.24, description: 'Rechazo o revisión manual estricta' },
            ],
          },
          features: [
            { name: 'ingreso_anual_usd', label: 'Ingreso anual (USD)', type: 'numeric', description: 'Ingresos verificados anuales', min: 18000, max: 180000, mean: 64000, std: 32000 },
            { name: 'ratio_deuda_ingreso', label: 'Ratio Deuda/Ingreso', type: 'numeric', description: 'Carga financiera actual (0 a 1)', min: 0.08, max: 0.78, mean: 0.36, std: 0.15, decimals: 2 },
            { name: 'score_crediticio', label: 'Score crediticio', type: 'numeric', description: 'Puntaje buró (300-850)', min: 420, max: 840, mean: 665, std: 85 },
            { name: 'antiguedad_laboral_anios', label: 'Antigüedad laboral', type: 'numeric', description: 'Años en empleo o empresa actual', min: 0.5, max: 20, mean: 5.8, std: 4.1, decimals: 1 },
            { name: 'monto_solicitado_usd', label: 'Monto solicitado (USD)', type: 'numeric', description: 'Capital requerido', min: 3000, max: 65000, mean: 22000, std: 13000 },
            { name: 'proposito_credito', label: 'Propósito', type: 'categorical', description: 'Destino declarado', categories: [{ value: 'Capital Trabajo', weight: 0.32 }, { value: 'Expansión', weight: 0.24 }, { value: 'Equipamiento', weight: 0.24 }, { value: 'Consolidación', weight: 0.2 }] },
            { name: 'region_sucursal', label: 'Región', type: 'categorical', description: 'Zona operativa', categories: [{ value: 'Metropolitana', weight: 0.4 }, { value: 'Norte', weight: 0.22 }, { value: 'Centro', weight: 0.2 }, { value: 'Sur', weight: 0.18 }] },
          ],
          effects: [
            { feature: 'score_crediticio', operator: '<=', thresholdNumber: 590, targetClass: 'Alto Riesgo', weightDelta: 2.4 },
            { feature: 'ratio_deuda_ingreso', operator: '>=', thresholdNumber: 0.48, targetClass: 'Alto Riesgo', weightDelta: 1.9 },
            { feature: 'score_crediticio', operator: '>=', thresholdNumber: 710, targetClass: 'Bajo Riesgo', weightDelta: 2.1 },
            { feature: 'ratio_deuda_ingreso', operator: '<=', thresholdNumber: 0.28, targetClass: 'Bajo Riesgo', weightDelta: 1.5 },
            { feature: 'antiguedad_laboral_anios', operator: '<=', thresholdNumber: 2, targetClass: 'Riesgo Medio', weightDelta: 1.1 },
            { feature: 'proposito_credito', operator: '==', thresholdValues: ['Consolidación'], targetClass: 'Riesgo Medio', weightDelta: 0.9 },
          ],
        },
      },
      {
        id: 'credit_fraude_binario',
        label: 'Caso 2 · Alerta de Fraude Transaccional (Binaria)',
        description:
          'Operaciones con tarjeta y banca digital evaluadas por monto atípico, cambio de dispositivo y país.',
        defaultRowCount: 520,
        defaultSeed: 3112,
        defaultMissingPct: 1,
        noiseLevel: 0.6,
        context: {
          company: 'Banco Digital Sur',
          sector: 'Banca y Medios de Pago',
          problem: 'Falsos positivos en bloqueos automáticos generan fricción con clientes legítimos en compras nocturnas.',
          objective: 'Identificar reglas precisas de transacción sospechosa reduciendo bloqueos erróneos.',
          variablesOfInterest: 'ratio_monto_habitual, dispositivo_nuevo, distancia_ultima_op_km, intentos_fallidos_24h',
          scenarioSummary: 'Detección binaria (Legítima vs Sospechosa) con variables de comportamiento transaccional.',
        },
        blueprint: {
          datasetTitle: 'Banco Digital · Detección de Fraude',
          scenarioSummary: 'Reglas de control antifraude equilibrando detección y experiencia de usuario.',
          targetVariable: {
            name: 'alerta_fraude',
            label: 'Resultado transacción',
            type: 'factor',
            problemType: 'binary',
            classes: [
              { name: 'Legítima', baseWeight: 0.76, description: 'Operación válida del titular' },
              { name: 'Sospechosa', baseWeight: 0.24, description: 'Requiere verificación o bloqueo' },
            ],
          },
          features: [
            { name: 'monto_operacion_usd', label: 'Monto (USD)', type: 'numeric', description: 'Valor de la transacción', min: 10, max: 4500, mean: 340, std: 420 },
            { name: 'ratio_monto_habitual', label: 'Ratio vs Promedio', type: 'numeric', description: 'Múltiplo sobre el gasto histórico del usuario', min: 0.2, max: 10, mean: 1.8, std: 1.7, decimals: 2 },
            { name: 'distancia_ultima_op_km', label: 'Distancia última op (km)', type: 'numeric', description: 'Salto geográfico respecto al evento previo', min: 0, max: 3500, mean: 120, std: 400 },
            { name: 'intentos_fallidos_24h', label: 'Intentos fallidos 24h', type: 'numeric', description: 'Errores de PIN/CVV recientes', min: 0, max: 6, mean: 0.5, std: 0.9 },
            { name: 'hora_dia', label: 'Hora del día (0-23)', type: 'numeric', description: 'Franja horaria local', min: 0, max: 23, mean: 14, std: 6 },
            { name: 'dispositivo_nuevo', label: 'Dispositivo nuevo', type: 'factor', description: '¿Equipo no reconocido previamente?', categories: [{ value: 'No', weight: 0.78 }, { value: 'Sí', weight: 0.22 }] },
            { name: 'canal_pago', label: 'Canal', type: 'categorical', description: 'Tipo de comercio', categories: [{ value: 'Comercio Físico', weight: 0.4 }, { value: 'E-Commerce', weight: 0.45 }, { value: 'Transferencia', weight: 0.15 }] },
          ],
          effects: [
            { feature: 'ratio_monto_habitual', operator: '>=', thresholdNumber: 3.5, targetClass: 'Sospechosa', weightDelta: 2.2 },
            { feature: 'dispositivo_nuevo', operator: '==', thresholdValues: ['Sí'], targetClass: 'Sospechosa', weightDelta: 1.6 },
            { feature: 'intentos_fallidos_24h', operator: '>=', thresholdNumber: 2, targetClass: 'Sospechosa', weightDelta: 1.9 },
            { feature: 'distancia_ultima_op_km', operator: '>=', thresholdNumber: 500, targetClass: 'Sospechosa', weightDelta: 1.4 },
            { feature: 'canal_pago', operator: '==', thresholdValues: ['Comercio Físico'], targetClass: 'Legítima', weightDelta: 1.2 },
          ],
        },
      },
    ],
  },
  {
    id: 'health_insurance',
    sector: 'Seguros y Salud',
    title: 'Renovación de Pólizas y Siniestralidad',
    summary:
      'Análisis de retención de asegurados individuales y corporativos frente a reajustes de prima y tiempos de atención.',
    cases: [
      {
        id: 'insurance_renewal',
        label: 'Caso 1 · Renovación Anual de Póliza (Binaria)',
        description:
          'Cartera de pólizas de salud con historial de reclamos, tiempo de reembolso y ajuste tarifario.',
        defaultRowCount: 400,
        defaultSeed: 5510,
        defaultMissingPct: 2,
        noiseLevel: 0.75,
        context: {
          company: 'VitalSalud Seguros',
          sector: 'Seguros y Salud',
          problem: 'Pérdida de asegurados en la ventana de renovación tras demoras en reembolsos.',
          objective: 'Predecir no renovaciones y focalizar llamadas de fidelización 45 días antes del vencimiento.',
          variablesOfInterest: 'tiempo_resolucion_horas, incremento_prima_pct, indice_satisfaccion, reclamos_anio, plan_cobertura',
          scenarioSummary: 'Clasificación binaria (Renueva vs No Renueva) enfocada en experiencia de siniestro y precio.',
        },
        blueprint: {
          datasetTitle: 'VitalSalud · Renovación de Pólizas',
          scenarioSummary: 'Predicción de renovación anual considerando tiempos de respuesta, satisfacción y alza de prima.',
          targetVariable: {
            name: 'renueva_poliza',
            label: 'Renovación',
            type: 'factor',
            problemType: 'binary',
            classes: [
              { name: 'Renueva', baseWeight: 0.62, description: 'Mantiene póliza un año más' },
              { name: 'No Renueva', baseWeight: 0.38, description: 'Cancela o migra a competidor' },
            ],
          },
          features: [
            { name: 'edad_titular', label: 'Edad del titular', type: 'numeric', description: 'Edad en años', min: 22, max: 74, mean: 42, std: 12 },
            { name: 'prima_anual_usd', label: 'Prima anual (USD)', type: 'numeric', description: 'Costo anual de la póliza', min: 420, max: 4800, mean: 1450, std: 680 },
            { name: 'incremento_prima_pct', label: 'Reajuste prima (%)', type: 'numeric', description: 'Aumento porcentual propuesto', min: 0, max: 28, mean: 9.5, std: 6.2, decimals: 1 },
            { name: 'reclamos_anio', label: 'Reclamos anuales', type: 'numeric', description: 'Siniestros presentados', min: 0, max: 12, mean: 2.8, std: 2.3 },
            { name: 'tiempo_resolucion_horas', label: 'Resolución (horas)', type: 'numeric', description: 'Promedio de respuesta de reembolso', min: 4, max: 140, mean: 42, std: 28 },
            { name: 'indice_satisfaccion', label: 'Satisfacción (1-10)', type: 'numeric', description: 'Calificación post-atención', min: 1, max: 10, mean: 7.3, std: 1.9, decimals: 1 },
            { name: 'plan_cobertura', label: 'Plan', type: 'factor', description: 'Cobertura contratada', categories: [{ value: 'Esencial', weight: 0.35 }, { value: 'Plus', weight: 0.42 }, { value: 'Integral', weight: 0.23 }] },
            { name: 'canal_asesor', label: 'Canal', type: 'categorical', description: 'Gestión comercial', categories: [{ value: 'Broker', weight: 0.45 }, { value: 'Asesor Interno', weight: 0.35 }, { value: 'Digital', weight: 0.2 }] },
          ],
          effects: [
            { feature: 'tiempo_resolucion_horas', operator: '>=', thresholdNumber: 60, targetClass: 'No Renueva', weightDelta: 1.9 },
            { feature: 'incremento_prima_pct', operator: '>=', thresholdNumber: 14, targetClass: 'No Renueva', weightDelta: 1.7 },
            { feature: 'indice_satisfaccion', operator: '<=', thresholdNumber: 5.5, targetClass: 'No Renueva', weightDelta: 1.8 },
            { feature: 'plan_cobertura', operator: '==', thresholdValues: ['Integral'], targetClass: 'Renueva', weightDelta: 1.1 },
            { feature: 'canal_asesor', operator: '==', thresholdValues: ['Broker'], targetClass: 'Renueva', weightDelta: 0.7 },
          ],
        },
      },
      {
        id: 'insurance_severity_multiclass',
        label: 'Caso 2 · Severidad de Siniestralidad (Multiclase)',
        description:
          'Clasificación de asegurados en Siniestralidad Baja, Media o Alta para tarificación actuarial.',
        defaultRowCount: 440,
        defaultSeed: 5599,
        defaultMissingPct: 2,
        noiseLevel: 0.68,
        context: {
          company: 'VitalSalud Seguros',
          sector: 'Seguros y Salud',
          problem: 'Desajuste entre prima cobrada y costo real de uso en segmentos de riesgo medio-alto.',
          objective: 'Clasificar el nivel de siniestralidad esperada para calibrar planes preventivos.',
          variablesOfInterest: 'edad_titular, consultas_preventivas, enfermedades_cronicas, imc_estimado, plan_cobertura',
          scenarioSummary: 'Clasificación multiclase de severidad médica (Baja, Media, Alta).',
        },
        blueprint: {
          datasetTitle: 'VitalSalud · Severidad de Siniestralidad',
          scenarioSummary: 'Clasificación de siniestralidad en tres niveles según perfil etario y medicina preventiva.',
          targetVariable: {
            name: 'nivel_siniestralidad',
            label: 'Nivel de siniestralidad',
            type: 'factor',
            problemType: 'multiclass',
            classes: [
              { name: 'Baja', baseWeight: 0.5, description: 'Uso menor al 40% de prima' },
              { name: 'Media', baseWeight: 0.32, description: 'Uso moderado dentro de margen técnico' },
              { name: 'Alta', baseWeight: 0.18, description: 'Supera umbral actuarial' },
            ],
          },
          features: [
            { name: 'edad_titular', label: 'Edad', type: 'numeric', description: 'Edad del asegurado', min: 20, max: 76, mean: 43, std: 14 },
            { name: 'consultas_preventivas', label: 'Chequeos preventivos/año', type: 'numeric', description: 'Controles médicos anuales', min: 0, max: 6, mean: 2.1, std: 1.4 },
            { name: 'condiciones_cronicas', label: 'Condiciones crónicas', type: 'numeric', description: 'Diagnósticos activos registrados', min: 0, max: 4, mean: 0.6, std: 0.9 },
            { name: 'urgencias_12m', label: 'Atenciones urgencia (12m)', type: 'numeric', description: 'Visitas a sala de urgencias', min: 0, max: 6, mean: 0.9, std: 1.1 },
            { name: 'plan_cobertura', label: 'Plan', type: 'factor', description: 'Cobertura contratada', categories: [{ value: 'Esencial', weight: 0.35 }, { value: 'Plus', weight: 0.4 }, { value: 'Integral', weight: 0.25 }] },
            { name: 'programa_bienestar', label: 'Programa bienestar', type: 'factor', description: 'Participación activa en prevención', categories: [{ value: 'Activo', weight: 0.42 }, { value: 'Inactivo', weight: 0.58 }] },
          ],
          effects: [
            { feature: 'condiciones_cronicas', operator: '>=', thresholdNumber: 2, targetClass: 'Alta', weightDelta: 2.2 },
            { feature: 'urgencias_12m', operator: '>=', thresholdNumber: 2, targetClass: 'Alta', weightDelta: 1.8 },
            { feature: 'edad_titular', operator: '>=', thresholdNumber: 58, targetClass: 'Media', weightDelta: 1.4 },
            { feature: 'programa_bienestar', operator: '==', thresholdValues: ['Activo'], targetClass: 'Baja', weightDelta: 1.5 },
            { feature: 'consultas_preventivas', operator: '>=', thresholdNumber: 3, targetClass: 'Baja', weightDelta: 1.2 },
          ],
        },
      },
    ],
  },
  {
    id: 'hr_talent',
    sector: 'Talento Humano y Operaciones',
    title: 'Rotación y Permanencia de Colaboradores',
    summary:
      'Diagnóstico predictivo de fuga de talento según carga laboral, compensación, distancia y clima.',
    cases: [
      {
        id: 'hr_turnover_multiclass',
        label: 'Caso 1 · Riesgo de Rotación (3 Niveles)',
        description:
          'Plantilla operativa y administrativa clasificada en Estable, Riesgo Moderado y Alta Probabilidad de Baja.',
        defaultRowCount: 420,
        defaultSeed: 7721,
        defaultMissingPct: 2,
        noiseLevel: 0.72,
        context: {
          company: 'Grupo Industrial Pacífico',
          sector: 'Manufactura y Operaciones',
          problem: 'Rotación temprana en turnos operativos que incrementa costos de reemplazo y curva de aprendizaje.',
          objective: 'Detectar perfiles de riesgo para intervenir con ajustes de turnos, capacitación y revisión salarial.',
          variablesOfInterest: 'satisfaccion_laboral, horas_extra_mes, incremento_salarial_pct, antiguedad_anios, area_trabajo',
          scenarioSummary: 'Clasificación multiclase del riesgo de rotación laboral.',
        },
        blueprint: {
          datasetTitle: 'Pacífico · Rotación de Talento',
          scenarioSummary: 'Segmentación predictiva de permanencia basada en carga horaria, clima y progresión salarial.',
          targetVariable: {
            name: 'riesgo_rotacion',
            label: 'Riesgo de rotación',
            type: 'factor',
            problemType: 'multiclass',
            classes: [
              { name: 'Estable', baseWeight: 0.48, description: 'Alta probabilidad de permanencia' },
              { name: 'Riesgo Moderado', baseWeight: 0.3, description: 'Señales de desgaste que requieren seguimiento' },
              { name: 'Alta Baja', baseWeight: 0.22, description: 'Riesgo inminente de renuncia' },
            ],
          },
          features: [
            { name: 'antiguedad_anios', label: 'Antigüedad (años)', type: 'numeric', description: 'Años en la compañía', min: 0.3, max: 18, mean: 4.5, std: 3.5, decimals: 1 },
            { name: 'horas_extra_mes', label: 'Horas extra / mes', type: 'numeric', description: 'Promedio mensual de sobretiempo', min: 0, max: 45, mean: 14, std: 10 },
            { name: 'satisfaccion_laboral', label: 'Satisfacción (1-10)', type: 'numeric', description: 'Encuesta de clima interno', min: 1, max: 10, mean: 6.8, std: 2.0, decimals: 1 },
            { name: 'distancia_trabajo_km', label: 'Distancia hogar (km)', type: 'numeric', description: 'Traslado diario', min: 1, max: 45, mean: 14, std: 9 },
            { name: 'incremento_salarial_pct', label: 'Ajuste salarial (%)', type: 'numeric', description: 'Último incremento anual', min: 0, max: 18, mean: 5.5, std: 3.8, decimals: 1 },
            { name: 'area_trabajo', label: 'Área', type: 'categorical', description: 'Gerencia funcional', categories: [{ value: 'Operaciones', weight: 0.42 }, { value: 'Comercial', weight: 0.28 }, { value: 'Tecnología', weight: 0.16 }, { value: 'Administración', weight: 0.14 }] },
            { name: 'modalidad', label: 'Modalidad', type: 'factor', description: 'Esquema de trabajo', categories: [{ value: 'Presencial', weight: 0.55 }, { value: 'Híbrida', weight: 0.3 }, { value: 'Remota', weight: 0.15 }] },
          ],
          effects: [
            { feature: 'horas_extra_mes', operator: '>=', thresholdNumber: 24, targetClass: 'Alta Baja', weightDelta: 2.1 },
            { feature: 'satisfaccion_laboral', operator: '<=', thresholdNumber: 4.8, targetClass: 'Alta Baja', weightDelta: 2.0 },
            { feature: 'incremento_salarial_pct', operator: '<=', thresholdNumber: 2.5, targetClass: 'Riesgo Moderado', weightDelta: 1.3 },
            { feature: 'distancia_trabajo_km', operator: '>=', thresholdNumber: 22, targetClass: 'Riesgo Moderado', weightDelta: 1.1 },
            { feature: 'satisfaccion_laboral', operator: '>=', thresholdNumber: 7.5, targetClass: 'Estable', weightDelta: 1.9 },
            { feature: 'antiguedad_anios', operator: '>=', thresholdNumber: 6, targetClass: 'Estable', weightDelta: 1.3 },
          ],
        },
      },
      {
        id: 'hr_desempeno_promocion',
        label: 'Caso 2 · Elegibilidad a Promoción Interna (Binaria)',
        description:
          'Evaluación objetiva de talento para ascenso según cumplimiento de metas, liderazgo y certificaciones.',
        defaultRowCount: 380,
        defaultSeed: 7805,
        defaultMissingPct: 1,
        noiseLevel: 0.65,
        context: {
          company: 'Grupo Industrial Pacífico',
          sector: 'Talento Humano',
          problem: 'Criterios heterogéneos entre gerencias para postular colaboradores a posiciones de liderazgo.',
          objective: 'Estandarizar reglas transparentes de promoción interna basadas en desempeño y formación.',
          variablesOfInterest: 'cumplimiento_metas_pct, evaluacion_liderazgo, capacitaciones_anio, proyectos_liderados',
          scenarioSummary: 'Clasificación binaria (Promovible vs En Desarrollo) con criterios meritocráticos.',
        },
        blueprint: {
          datasetTitle: 'Pacífico · Promoción Interna',
          scenarioSummary: 'Reglas interpretables para identificar candidatos listos para promoción.',
          targetVariable: {
            name: 'elegible_promocion',
            label: 'Elegibilidad',
            type: 'factor',
            problemType: 'binary',
            classes: [
              { name: 'Promovible', baseWeight: 0.34, description: 'Listo para siguiente nivel' },
              { name: 'En Desarrollo', baseWeight: 0.66, description: 'Requiere consolidación previa' },
            ],
          },
          features: [
            { name: 'cumplimiento_metas_pct', label: 'Cumplimiento KPI (%)', type: 'numeric', description: 'Logro promedio anual de objetivos', min: 55, max: 130, mean: 94, std: 14 },
            { name: 'evaluacion_liderazgo', label: 'Evaluación 360 (1-5)', type: 'numeric', description: 'Puntaje de competencias directivas', min: 1.5, max: 5, mean: 3.6, std: 0.8, decimals: 1 },
            { name: 'capacitaciones_anio', label: 'Horas formación/año', type: 'numeric', description: 'Entrenamiento completado', min: 0, max: 80, mean: 28, std: 18 },
            { name: 'proyectos_liderados', label: 'Proyectos liderados', type: 'numeric', description: 'Iniciativas transversales dirigidas', min: 0, max: 8, mean: 2.2, std: 1.8 },
            { name: 'antiguedad_puesto_anios', label: 'Años en puesto actual', type: 'numeric', description: 'Madurez en el rol actual', min: 0.5, max: 7, mean: 2.6, std: 1.4, decimals: 1 },
            { name: 'certificacion_tecnica', label: 'Certificación vigente', type: 'factor', description: 'Acreditación de especialidad', categories: [{ value: 'Sí', weight: 0.45 }, { value: 'No', weight: 0.55 }] },
          ],
          effects: [
            { feature: 'cumplimiento_metas_pct', operator: '>=', thresholdNumber: 102, targetClass: 'Promovible', weightDelta: 2.1 },
            { feature: 'evaluacion_liderazgo', operator: '>=', thresholdNumber: 4.1, targetClass: 'Promovible', weightDelta: 1.8 },
            { feature: 'proyectos_liderados', operator: '>=', thresholdNumber: 3, targetClass: 'Promovible', weightDelta: 1.3 },
            { feature: 'antiguedad_puesto_anios', operator: '<=', thresholdNumber: 1.2, targetClass: 'En Desarrollo', weightDelta: 1.6 },
          ],
        },
      },
    ],
  },
  {
    id: 'logistics_sla',
    sector: 'Logística y Cadena de Suministro',
    title: 'Cumplimiento de Entregas SLA',
    summary:
      'Predicción de retrasos logísticos en última milla y rutas nacionales según saturación y complejidad.',
    cases: [
      {
        id: 'logistics_sla_3class',
        label: 'Caso 1 · Cumplimiento SLA en Ruta (3 Clases)',
        description:
          'Despachos clasificados en A Tiempo, Retraso Leve y Retraso Crítico para planificar capacidad.',
        defaultRowCount: 460,
        defaultSeed: 6401,
        defaultMissingPct: 2,
        noiseLevel: 0.7,
        context: {
          company: 'TransRuta Logística',
          sector: 'Logística y Transporte',
          problem: 'Incumplimiento de ventanas horarias en rutas con alta saturación de bodega.',
          objective: 'Anticipar despachos en riesgo de retraso crítico para reasignar flota prioritaria.',
          variablesOfInterest: 'saturacion_almacen_pct, paradas_ruta, distancia_envio_km, tipo_transporte, clima_ruta',
          scenarioSummary: 'Clasificación multiclase de cumplimiento operativo SLA.',
        },
        blueprint: {
          datasetTitle: 'TransRuta · Cumplimiento SLA',
          scenarioSummary: 'Predicción operativa de entregas a tiempo frente a cuellos de botella en almacén y ruta.',
          targetVariable: {
            name: 'estado_sla',
            label: 'Estado de entrega SLA',
            type: 'factor',
            problemType: 'multiclass',
            classes: [
              { name: 'A Tiempo', baseWeight: 0.52, description: 'Cumple ventana pactada' },
              { name: 'Retraso Leve', baseWeight: 0.28, description: 'Demora menor a 4 horas' },
              { name: 'Retraso Crítico', baseWeight: 0.2, description: 'Incumplimiento severo > 4h' },
            ],
          },
          features: [
            { name: 'distancia_envio_km', label: 'Distancia (km)', type: 'numeric', description: 'Recorrido total planificado', min: 15, max: 950, mean: 260, std: 190 },
            { name: 'peso_carga_kg', label: 'Peso carga (kg)', type: 'numeric', description: 'Tonelaje del despacho', min: 20, max: 4500, mean: 1100, std: 850 },
            { name: 'saturacion_almacen_pct', label: 'Saturación almacén (%)', type: 'numeric', description: 'Ocupación de andenes al despacho', min: 30, max: 99, mean: 70, std: 15 },
            { name: 'paradas_ruta', label: 'Paradas en ruta', type: 'numeric', description: 'Puntos de entrega intermedios', min: 1, max: 18, mean: 6.5, std: 4 },
            { name: 'tipo_transporte', label: 'Flota', type: 'categorical', description: 'Vehículo asignado', categories: [{ value: 'Van Express', weight: 0.38 }, { value: 'Camión Mediano', weight: 0.4 }, { value: 'Tráiler', weight: 0.22 }] },
            { name: 'prioridad_envio', label: 'Prioridad', type: 'factor', description: 'Acuerdo de servicio', categories: [{ value: 'Estándar', weight: 0.55 }, { value: 'Prioritario', weight: 0.3 }, { value: 'Crítico', weight: 0.15 }] },
            { name: 'clima_ruta', label: 'Condición climática', type: 'factor', description: 'Estado meteorológico en corredor', categories: [{ value: 'Despejado', weight: 0.62 }, { value: 'Lluvia', weight: 0.26 }, { value: 'Tormenta / Niebla', weight: 0.12 }] },
          ],
          effects: [
            { feature: 'saturacion_almacen_pct', operator: '>=', thresholdNumber: 84, targetClass: 'Retraso Crítico', weightDelta: 2.1 },
            { feature: 'clima_ruta', operator: '==', thresholdValues: ['Tormenta / Niebla'], targetClass: 'Retraso Crítico', weightDelta: 1.9 },
            { feature: 'paradas_ruta', operator: '>=', thresholdNumber: 10, targetClass: 'Retraso Leve', weightDelta: 1.5 },
            { feature: 'distancia_envio_km', operator: '>=', thresholdNumber: 450, targetClass: 'Retraso Leve', weightDelta: 1.2 },
            { feature: 'prioridad_envio', operator: '==', thresholdValues: ['Crítico'], targetClass: 'A Tiempo', weightDelta: 1.6 },
            { feature: 'saturacion_almacen_pct', operator: '<=', thresholdNumber: 65, targetClass: 'A Tiempo', weightDelta: 1.5 },
          ],
        },
      },
      {
        id: 'logistics_ultima_milla',
        label: 'Caso 2 · Entrega Exitosa en Primer Intento (Binaria)',
        description:
          'Despachos urbanos B2C evaluados por franja horaria, confirmación previa y zona de entrega.',
        defaultRowCount: 500,
        defaultSeed: 6488,
        defaultMissingPct: 2,
        noiseLevel: 0.72,
        context: {
          company: 'TransRuta Última Milla',
          sector: 'Logística Urbana',
          problem: 'Altos costos por segundas visitas cuando el destinatario no recibe el paquete en primer intento.',
          objective: 'Predecir entregas fallidas en primer intento para activar confirmación anticipada.',
          variablesOfInterest: 'confirmacion_whatsapp, franja_horaria, intentos_contacto, zona_urbana, pago_contraentrega',
          scenarioSummary: 'Clasificación binaria de éxito en primera visita de reparto.',
        },
        blueprint: {
          datasetTitle: 'TransRuta · Primer Intento Urbano',
          scenarioSummary: 'Factores determinantes para lograr entrega exitosa en la primera visita domiciliaria.',
          targetVariable: {
            name: 'entrega_primer_intento',
            label: 'Resultado primera visita',
            type: 'factor',
            problemType: 'binary',
            classes: [
              { name: 'Exitosa', baseWeight: 0.68, description: 'Paquete entregado en primer intento' },
              { name: 'Fallida', baseWeight: 0.32, description: 'Requiere reprogramación' },
            ],
          },
          features: [
            { name: 'ventana_avisada_horas', label: 'Aviso previo (horas)', type: 'numeric', description: 'Anticipación de notificación al cliente', min: 0, max: 24, mean: 6, std: 5 },
            { name: 'peso_paquete_kg', label: 'Peso paquete (kg)', type: 'numeric', description: 'Peso del envío urbano', min: 0.5, max: 35, mean: 5.5, std: 6, decimals: 1 },
            { name: 'valor_declarado_usd', label: 'Valor (USD)', type: 'numeric', description: 'Monto de la compra', min: 10, max: 850, mean: 140, std: 130 },
            { name: 'confirmacion_cliente', label: 'Confirmó por WhatsApp', type: 'factor', description: 'Respuesta previa a salida de ruta', categories: [{ value: 'Confirmado', weight: 0.58 }, { value: 'Sin Respuesta', weight: 0.42 }] },
            { name: 'franja_horaria', label: 'Franja', type: 'categorical', description: 'Horario de reparto', categories: [{ value: 'Mañana', weight: 0.35 }, { value: 'Tarde', weight: 0.4 }, { value: 'Noche', weight: 0.25 }] },
            { name: 'pago_contraentrega', label: 'Contraentrega', type: 'factor', description: 'Cobro en domicilio', categories: [{ value: 'No', weight: 0.72 }, { value: 'Sí', weight: 0.28 }] },
          ],
          effects: [
            { feature: 'confirmacion_cliente', operator: '==', thresholdValues: ['Confirmado'], targetClass: 'Exitosa', weightDelta: 2.1 },
            { feature: 'pago_contraentrega', operator: '==', thresholdValues: ['Sí'], targetClass: 'Fallida', weightDelta: 1.5 },
            { feature: 'ventana_avisada_horas', operator: '<=', thresholdNumber: 2, targetClass: 'Fallida', weightDelta: 1.6 },
            { feature: 'franja_horaria', operator: '==', thresholdValues: ['Noche'], targetClass: 'Exitosa', weightDelta: 0.9 },
          ],
        },
      },
    ],
  },
];

