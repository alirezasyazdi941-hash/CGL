import { normalizePredictionString } from './engines-systematicity.js';
export const STRUCTURAL_LEVELS = [
    { level: 1, labelEn: 'Level 1: Atomic', labelFa: 'سطح ۱: اتمی' },
    { level: 2, labelEn: 'Level 2: Simple Composition', labelFa: 'سطح ۲: ترکیب ساده' },
    { level: 3, labelEn: 'Level 3: Multi-Component', labelFa: 'سطح ۳: چندجزئی' },
    { level: 4, labelEn: 'Level 4: Nested Composition', labelFa: 'سطح ۴: ترکیب تودرتو' },
    { level: 5, labelEn: 'Level 5: Hierarchical Structure', labelFa: 'سطح ۵: ساختار سلسله‌مراتبی' },
    { level: 6, labelEn: 'Level 6: Multi-Step Relational Structure', labelFa: 'سطح ۶: ساختار رابطه‌ای چندمرحله‌ای' },
];
export function countAstNodes(node) {
    let count = 1;
    if (node.children) {
        for (const c of node.children)
            count += countAstNodes(c);
    }
    return count;
}
export function extractAstShapeSignature(node) {
    if (!node.children || node.children.length === 0) {
        return node.kind;
    }
    return `${node.kind}(${node.children.map(extractAstShapeSignature).join(',')})`;
}
/**
 * Separates local constituent errors (e.g., an inner primitive/attribute wrong while outer frame matches)
 * from global structural errors (wrong outer operator, missing clause, or broken hierarchy).
 */
export function classifyLocalVsGlobalError(truth, pred) {
    const normT = normalizePredictionString(truth);
    const normP = normalizePredictionString(pred);
    if (normT === normP)
        return 'exact';
    const prefixT = normT.split(/[:(\[]/)[0];
    const prefixP = normP.split(/[:(\[]/)[0];
    const depthT = (normT.match(/[(|\[]/g) ?? []).length;
    const depthP = (normP.match(/[(|\[]/g) ?? []).length;
    if (prefixT === prefixP && Math.abs(depthT - depthP) <= 1) {
        return 'local_error';
    }
    return 'global_error';
}
export function evaluateStructuralGeneralization(samples, predictions) {
    const predMap = new Map(predictions.map((p) => [p.sampleId, p]));
    const trainSignatures = new Set(samples.filter((s) => s.split === 'train').map((s) => extractAstShapeSignature(s.ast)));
    let seenTotal = 0;
    let seenCorrect = 0;
    let novelTotal = 0;
    let novelCorrect = 0;
    let totalDepth = 0;
    let maxDepth = 0;
    const levelBuckets = new Map();
    for (const lvl of STRUCTURAL_LEVELS) {
        levelBuckets.set(lvl.level, { total: 0, correct: 0, localErrors: 0, globalErrors: 0 });
    }
    for (const sample of samples) {
        const lvl = Math.min(6, Math.max(1, sample.depth));
        totalDepth += lvl;
        if (lvl > maxDepth)
            maxDepth = lvl;
        const p = predMap.get(sample.id);
        const predStr = p && p.parsedValid ? p.predicted : '';
        const errKind = p && p.parsedValid ? classifyLocalVsGlobalError(sample.groundTruth, predStr) : 'global_error';
        const isCorrect = errKind === 'exact';
        const bucket = levelBuckets.get(lvl);
        bucket.total++;
        if (isCorrect)
            bucket.correct++;
        else if (errKind === 'local_error')
            bucket.localErrors++;
        else
            bucket.globalErrors++;
        const sig = extractAstShapeSignature(sample.ast);
        if (sample.split === 'test') {
            if (trainSignatures.has(sig)) {
                seenTotal++;
                if (isCorrect)
                    seenCorrect++;
            }
            else {
                novelTotal++;
                if (isCorrect)
                    novelCorrect++;
            }
        }
    }
    const levelPerformance = STRUCTURAL_LEVELS.map((lvl) => {
        const b = levelBuckets.get(lvl.level);
        return {
            level: lvl.level,
            label: lvl.labelEn,
            total: b.total,
            correct: b.correct,
            accuracy: b.total > 0 ? b.correct / b.total : 0,
            localErrorRate: b.total > 0 ? b.localErrors / b.total : 0,
            globalErrorRate: b.total > 0 ? b.globalErrors / b.total : 0,
        };
    });
    return {
        levelPerformance,
        seenStructureAccuracy: seenTotal > 0 ? seenCorrect / seenTotal : 0,
        novelStructureAccuracy: novelTotal > 0 ? novelCorrect / novelTotal : 0,
        meanAstDepth: samples.length > 0 ? totalDepth / samples.length : 0,
        maxAstDepth: maxDepth,
    };
}
