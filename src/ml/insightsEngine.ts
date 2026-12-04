import type {
  BusinessContext,
  BusinessRecommendation,
  CausalityNote,
  DatasetSummary,
  ExecutiveInsights,
  TrainedModelResult,
} from './types';

export function generateDeterministicInsights(
  dataset: DatasetSummary,
  model: TrainedModelResult,
  businessContext: BusinessContext
): ExecutiveInsights {
  const topFeatures = model.featureImportances.filter((f) => f.importancePct > 0);
  const f1 = topFeatures[0];
  const f2 = topFeatures[1];
  const f3 = topFeatures[2];

  const sortedRules = [...model.rules].sort(
    (a, b) => b.confidence * Math.log(b.samples + 1) - a.confidence * Math.log(a.samples + 1)
  );
  const topRule = sortedRules[0];
  const secondRule = sortedRules[1];

  // Find a rule targeting a minority/risk/positive class if available
  const sortedClassesBySupport = [...model.testMetrics.perClass].sort((a, b) => a.support - b.support);
  const focusClass = sortedClassesBySupport[0]?.label ?? model.classLabels[0];
  const focusClassMetrics =
    model.testMetrics.perClass.find((c) => c.label === focusClass) ?? model.testMetrics.perClass[0];
  const focusRule =
    sortedRules.find((r) => r.predictedClass === focusClass) ?? topRule;

  const testAccPct = (model.testMetrics.accuracy * 100).toFixed(1);
  const balAccPct = (model.testMetrics.balancedAccuracy * 100).toFixed(1);
  const f1Pct = (model.testMetrics.f1Macro * 100).toFixed(1);
  const gapPts = (model.fitDiagnostic.gap * 100).toFixed(1);

  const company = businessContext.company || dataset.name;
  const sector = businessContext.sector || 'la operación analizada';

  const resumenEjecutivo = `Para ${company} (${sector}), el árbol de decisión (${model.hyperparameters.criterion.toUpperCase()}, profundidad real ${model.actualMaxDepth}, ${model.leafCount} reglas terminales) alcanzó un Accuracy de prueba de ${testAccPct}% y Balanced Accuracy de ${balAccPct}% (F1-Macro ${f1Pct}%) sobre ${model.testCount} registros no vistos, con diagnóstico "${model.fitDiagnostic.label}". Las variables con mayor poder discriminante sobre "${model.targetColumn}" son ${topFeatures
    .slice(0, 3)
    .map((f) => `${f.feature} (${f.importancePct}%)`)
    .join(', ')}.`;

  const recomendaciones: BusinessRecommendation[] = [
    {
      perspectiva: 'marketing',
      titulo: `Activación comercial guiada por ${f1?.feature ?? model.featureColumns[0]}`,
      hallazgo: f1
        ? `La variable "${f1.feature}" concentra el ${f1.importancePct}% de la reducción de impureza del árbol (${f1.splitsCount} divisiones), siendo el principal predictor de "${model.targetColumn}".`
        : `El modelo identifica reglas segmentadas para predecir "${model.targetColumn}".`,
      evidenciaEstadistica: topRule
        ? `Regla ${topRule.id}: ${topRule.conditions.join(' Y ') || 'Raíz'} → ${topRule.predictedClass} con ${(topRule.confidence * 100).toFixed(1)}% de pureza en ${topRule.samples} registros (${topRule.supportPct}% del entrenamiento).`
        : `Accuracy prueba ${testAccPct}% · Balanced Accuracy ${balAccPct}%.`,
      interpretacionEmpresarial: `Las campañas de adquisición, retención o fidelización en ${company} tendrán mayor retorno si dejan de aplicarse de forma masiva y se disparan cuando un cliente cruza los umbrales detectados en ${f1?.feature ?? 'la variable líder'}.`,
      accionSugerida: `Configurar disparadores automáticos de CRM/campaña sobre el segmento definido por ${topRule?.conditions.slice(0, 2).join(' y ') || f1?.feature || 'las reglas principales'}, personalizando oferta y mensaje según la clase predicha (${topRule?.predictedClass ?? focusClass}).`,
      kpiSeguimiento: `Tasa de conversión/retención en el segmento ${topRule?.predictedClass ?? focusClass} y ROI incremental de campaña frente a grupo control.`,
    },
    {
      perspectiva: 'estrategia',
      titulo: `Mitigación de riesgo y optimización de ${focusClass}`,
      hallazgo: focusClassMetrics
        ? `Para la clase "${focusClass}" (soporte: ${focusClassMetrics.support} casos en prueba), el modelo logra Recall de ${(focusClassMetrics.recall * 100).toFixed(1)}%, Precision de ${(focusClassMetrics.precision * 100).toFixed(1)}% y Especificidad de ${(focusClassMetrics.specificity * 100).toFixed(1)}%.`
        : `El modelo evalúa el equilibrio de riesgo entre las clases de ${model.targetColumn}.`,
      evidenciaEstadistica:
        model.misclassificationPairs.length > 0
          ? `Principal confusión en prueba: "${model.misclassificationPairs[0].actual}" predicho como "${model.misclassificationPairs[0].predicted}" (${model.misclassificationPairs[0].count} casos, ${model.misclassificationPairs[0].pctOfErrors.toFixed(1)}% de los errores). Brecha Train-Test: ${gapPts} pts.`
          : `0 errores registrados en prueba · Brecha Train-Test: ${gapPts} pts.`,
      interpretacionEmpresarial: `El árbol permite cuantificar exactamente dónde concentrar capacidad operativa para atender "${focusClass}" sin sobredimensionar costos en perfiles estables.`,
      accionSugerida: focusRule
        ? `Establecer un protocolo preventivo obligatorio para casos que cumplan: ${focusRule.conditions.join(' Y ') || 'perfil de riesgo'}, acompañado de revisión quincenal de falsos negativos.`
        : `Integrar las reglas de decisión del modelo como filtro de priorización operativa semanal.`,
      kpiSeguimiento: `Reducción de incidencia en "${focusClass}" (%) y mejora en Recall de clase objetivo sin degradar Precision.`,
    },
    {
      perspectiva: 'comunicacion',
      titulo: 'Narrativa ejecutiva transparente y auditable',
      hallazgo: `El comportamiento de "${model.targetColumn}" queda explicado en ${model.leafCount} reglas comprensibles apoyadas principalmente en ${f1?.feature ?? 'las variables principales'}${f2 ? ` y ${f2.feature} (${f2.importancePct}%)` : ''}.`,
      evidenciaEstadistica: `Desempeño validado fuera de muestra: Accuracy ${testAccPct}%, Balanced Accuracy ${balAccPct}%, F1-Macro ${f1Pct}%, Especificidad Macro ${(model.testMetrics.specificityMacro * 100).toFixed(1)}%.`,
      interpretacionEmpresarial: `A diferencia de modelos de caja negra, los comités directivos, áreas comerciales y equipos de cumplimiento pueden auditar cada umbral exacto antes de aprobar cambios de política.`,
      accionSugerida: `Presentar a dirección el diagrama del árbol junto con las 3 reglas de mayor soporte (${sortedRules
        .slice(0, 3)
        .map((r) => `${r.id}: ${r.predictedClass}`)
        .join(' · ')}) como guía oficial de criterios de decisión.`,
      kpiSeguimiento: `Adopción operativa de reglas (%) por equipos comerciales/operativos y tiempo de aprobación de políticas.`,
    },
    {
      perspectiva: 'segmentacion',
      titulo: `Diferenciación operativa en ${Math.min(model.rules.length, 4)} perfiles accionables`,
      hallazgo: secondRule
        ? `El modelo separa claramente micro-segmentos contrastantes: ${topRule.id} (${topRule.predictedClass}, ${topRule.supportPct}% soporte) frente a ${secondRule.id} (${secondRule.predictedClass}, ${secondRule.supportPct}% soporte).`
        : `El modelo identifica perfiles diferenciados por pureza y volumen en las hojas del árbol.`,
      evidenciaEstadistica: sortedRules
        .slice(0, 3)
        .map(
          (r) =>
            `${r.id} [${r.predictedClass}]: ${r.samples} reg. (${r.supportPct}%), confianza ${(r.confidence * 100).toFixed(1)}%`
        )
        .join(' | '),
      interpretacionEmpresarial: `Tratar todos los perfiles con una política única desperdicia presupuesto en segmentos de baja propensión o baja sensibilidad; cada hoja del árbol define un playbook diferenciado.`,
      accionSugerida: `Asignar ofertas, frecuencia de contacto o reglas de atención diferenciadas para cada una de las hojas principales (${sortedRules
        .slice(0, 3)
        .map((r) => r.id)
        .join(', ')}), monitoreando migraciones entre segmentos cada mes.`,
      kpiSeguimiento: `Tasa de migración positiva entre segmentos y margen neto por segmento clasificado.`,
    },
  ];

  // Causal distinction table for top predictors
  const analisisCausalidad: CausalityNote[] = topFeatures.slice(0, 4).map((fi, idx) => {
    const relatedRule = sortedRules.find((r) =>
      r.conditions.some((c) => c.startsWith(fi.feature))
    );
    const condSample =
      relatedRule?.conditions.find((c) => c.startsWith(fi.feature)) ??
      `${fi.feature} (${fi.splitsCount} cortes en el árbol)`;

    return {
      variable: fi.feature,
      relacionObservada: `Aporta ${fi.importancePct}% de importancia predictiva (${condSample} → ${relatedRule?.predictedClass ?? model.classLabels[0]}).`,
      clasificacion:
        idx === 0 ? 'Predicción' : idx === 1 ? 'Correlación' : 'Posible Causalidad / Requiere Experimento',
      explicacion: `El árbol detecta que los cortes sobre "${fi.feature}" reducen la impureza de "${model.targetColumn}", lo cual prueba capacidad predictiva y asociación condicional en los datos históricos, pero no garantiza por sí solo que manipular "${fi.feature}" cause directamente el cambio de clase (pueden existir variables confusoras no observadas).`,
      validacionRecomendada: `Diseñar una prueba A/B controlada o experimento piloto interviniendo sobre "${fi.feature}" en el segmento definido por ${relatedRule?.id ?? 'la regla principal'} y medir la diferencia real frente al grupo de control.`,
    };
  });

  const advertenciasMetodologicas: string[] = [
    `División estricta ${Math.round(model.hyperparameters.trainRatio * 100)}/${Math.round((1 - model.hyperparameters.trainRatio) * 100)} (semilla ${model.hyperparameters.randomSeed}, muestreo ${model.hyperparameters.stratified ? 'estratificado' : 'aleatorio'}) con imputación ajustada solo en entrenamiento para evitar fuga de información.`,
    `Diagnóstico de generalización: ${model.fitDiagnostic.label} (brecha Train-Test de ${gapPts} puntos porcentuales).`,
  ];

  if (dataset.totalMissingCells > 0) {
    advertenciasMetodologicas.push(
      `El dataset original contenía ${dataset.totalMissingCells} celdas faltantes imputadas de manera determinística (mediana/moda del conjunto de entrenamiento).`
    );
  }
  if (dataset.duplicateCount > 0) {
    advertenciasMetodologicas.push(
      `Se detectaron ${dataset.duplicateCount} registros duplicados; se recomienda limpiarlos antes de tomar decisiones de producción para no sesgar los conteos de soporte.`
    );
  }

  return {
    resumenEjecutivo,
    recomendaciones,
    analisisCausalidad,
    advertenciasMetodologicas,
  };
}
