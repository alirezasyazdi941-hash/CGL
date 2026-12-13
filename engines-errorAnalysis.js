import { normalizePredictionString } from './engines-systematicity.js';
export const ERROR_CATEGORY_LABELS = {
    object_recognition_error: { en: 'Object Recognition Error', fa: 'خطای تشخیص شیء' },
    attribute_binding_error: { en: 'Attribute Binding Error', fa: 'خطای اتصال ویژگی' },
    relation_error: { en: 'Relation Error', fa: 'خطای رابطه' },
    structural_error: { en: 'Structural Error', fa: 'خطای ساختاری' },
    composition_error: { en: 'Composition Error', fa: 'خطای ترکیب' },
    logical_error: { en: 'Logical Error', fa: 'خطای منطقی' },
    parsing_error: { en: 'Parsing Error', fa: 'خطای تجزیه خروجی' },
    ambiguity_error: { en: 'Ambiguity Error', fa: 'خطای ابهام' },
    missing_prediction: { en: 'Missing Prediction', fa: 'پیش‌بینی مفقود' },
    invalid_prediction: { en: 'Invalid Prediction', fa: 'پیش‌بینی نامعتبر' },
};
export function classifySingleError(sample, pred) {
    if (!pred) {
        return {
            sampleId: sample.id,
            expression: sample.expression,
            groundTruth: sample.groundTruth,
            predicted: '',
            category: 'missing_prediction',
            depth: sample.depth,
            compositionType: sample.compositionType,
            relationsUsed: sample.relationsUsed,
            rationale: 'No prediction record found for this sample ID.',
        };
    }
    if (!pred.parsedValid) {
        return {
            sampleId: sample.id,
            expression: sample.expression,
            groundTruth: sample.groundTruth,
            predicted: pred.rawOutput || pred.predicted,
            category: pred.parseError ? 'parsing_error' : 'invalid_prediction',
            depth: sample.depth,
            compositionType: sample.compositionType,
            relationsUsed: sample.relationsUsed,
            rationale: pred.parseError ?? 'Output failed parser validity check.',
        };
    }
    const truth = normalizePredictionString(sample.groundTruth);
    const got = normalizePredictionString(pred.predicted);
    if (truth === got)
        return null;
    let category = 'composition_error';
    let rationale = 'Predicted composition differs from canonical ground truth.';
    const logicalOps = ['AND', 'OR', 'NOT', 'IMPLIES', 'XOR'];
    const truthOp = logicalOps.find((op) => truth.includes(op));
    const gotOp = logicalOps.find((op) => got.includes(op));
    if (got.length === 0) {
        category = 'invalid_prediction';
        rationale = 'Empty prediction string after normalization.';
    }
    else if (truthOp && gotOp !== truthOp) {
        category = 'logical_error';
        rationale = `Logical operator mismatch: expected ${truthOp}, observed ${gotOp ?? 'none'}.`;
    }
    else if (sample.relationsUsed.length > 0 && sample.relationsUsed.some((r) => truth.includes(r) && !got.includes(r))) {
        category = 'relation_error';
        rationale = `Expected relation predicate (${sample.relationsUsed.join(', ')}) missing or inverted in prediction.`;
    }
    else if (truth.startsWith('ENTITY:') && got.startsWith('ENTITY:')) {
        const tParts = truth.split('|');
        const gParts = got.split('|');
        if (tParts[0] === gParts[0] && tParts[1] !== gParts[1]) {
            category = 'attribute_binding_error';
            rationale = 'Object entity recognized accurately, but attribute binding failed.';
        }
        else if (tParts[0] !== gParts[0] && tParts[1] === gParts[1]) {
            category = 'object_recognition_error';
            rationale = 'Attribute matched, but target object entity was misidentified.';
        }
        else {
            category = 'attribute_binding_error';
            rationale = 'Cross-entity or swapped attribute-object binding mismatch.';
        }
    }
    else if (truth.split(/[:(\[]/)[0] !== got.split(/[:(\[]/)[0]) {
        category = 'structural_error';
        rationale = 'Outer syntactic/structural frame does not match target AST root.';
    }
    else if (got.includes('OR') && !truth.includes('OR')) {
        category = 'ambiguity_error';
        rationale = 'Prediction introduced unresolved disjunctive ambiguity.';
    }
    return {
        sampleId: sample.id,
        expression: sample.expression,
        groundTruth: sample.groundTruth,
        predicted: pred.predicted,
        category,
        depth: sample.depth,
        compositionType: sample.compositionType,
        relationsUsed: sample.relationsUsed,
        rationale,
    };
}
export function classifyErrors(samples, predMap) {
    const errors = [];
    for (const s of samples) {
        const err = classifySingleError(s, predMap.get(s.id));
        if (err)
            errors.push(err);
    }
    return errors;
}
export function summarizeErrors(errors) {
    const catCounts = new Map();
    const depthCounts = new Map();
    const typeCounts = new Map();
    const relCounts = new Map();
    for (const err of errors) {
        catCounts.set(err.category, (catCounts.get(err.category) ?? 0) + 1);
        depthCounts.set(err.depth, (depthCounts.get(err.depth) ?? 0) + 1);
        typeCounts.set(err.compositionType, (typeCounts.get(err.compositionType) ?? 0) + 1);
        for (const r of err.relationsUsed) {
            relCounts.set(r, (relCounts.get(r) ?? 0) + 1);
        }
    }
    const totalErrors = errors.length;
    const byCategory = Array.from(catCounts.entries())
        .map(([category, count]) => ({
        category,
        count,
        ratio: totalErrors > 0 ? count / totalErrors : 0,
    }))
        .sort((a, b) => b.count - a.count);
    const byDepth = Array.from(depthCounts.entries())
        .sort((a, b) => a[0] - b[0])
        .map(([depth, count]) => ({ depth, count }));
    const byType = Array.from(typeCounts.entries())
        .map(([type, count]) => ({ type, count }))
        .sort((a, b) => b.count - a.count);
    const byRelation = Array.from(relCounts.entries())
        .map(([relation, count]) => ({ relation, count }))
        .sort((a, b) => b.count - a.count);
    return { totalErrors, byCategory, byDepth, byType, byRelation };
}
