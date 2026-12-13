import { classifyErrors } from './engines-errorAnalysis.js';
import { computeClassificationMetrics } from './engines-statistics.js';
export const EVALUATION_PROTOCOL_VERSION = 'cgl-eval-1.0.0';
/**
 * Normalize ground truth and predicted strings for exact structural/semantic matching.
 * Never alters semantic token order (so "Blue Car" != "Red Bicycle" and swapped args fail).
 */
export function normalizePredictionString(raw) {
    return raw
        .trim()
        .replace(/\s+/g, ' ')
        .replace(/\s*([(),:|>=\[\]])\s*/g, '$1');
}
export const SYSTEMATICITY_METRIC_DEFINITIONS = [
    {
        metric: 'Seen Composition Accuracy',
        formula: 'Acc_seen = (1 / N_seen) * Σ I(ŷ_i == y_i)',
        note: 'Accuracy on compositions sampled from the training distribution.',
        isStandardEstablishedMetric: true,
    },
    {
        metric: 'Novel Composition Accuracy (Systematicity Accuracy)',
        formula: 'Acc_unseen = (1 / N_unseen) * Σ I(ŷ_j == y_j)',
        note: 'Accuracy on held-out test compositions constructed from seen primitives under split-integrity controls.',
        isStandardEstablishedMetric: true,
    },
    {
        metric: 'Generalization Gap',
        formula: 'Gap = Acc_seen - Acc_unseen',
        note: 'Positive gap indicates stronger performance on seen combinations than on novel combinations.',
        isStandardEstablishedMetric: true,
    },
    {
        metric: 'Complexity-Adjusted Accuracy (Proposed Diagnostic)',
        formula: 'Acc_comp_adj = Σ(d_i * I(ŷ_i == y_i)) / Σ(d_i)',
        note: 'Depth-weighted accuracy (proposed CGL diagnostic metric, not a standardized community metric).',
        isStandardEstablishedMetric: false,
    },
    {
        metric: 'Compositional Transfer Rate (Proposed Diagnostic)',
        formula: 'CTR = Acc_unseen / max(ε, Acc_seen), ε = 1e-6',
        note: 'Ratio of novel-combination accuracy to seen-combination accuracy (proposed CGL diagnostic ratio; undefined when Acc_seen ≈ 0).',
        isStandardEstablishedMetric: false,
    },
];
export function evaluatePredictions(params) {
    const { samples, predictions, model, datasetId, datasetHash, multiRunSets } = params;
    const predMap = new Map();
    for (const p of predictions) {
        predMap.set(p.sampleId, p);
    }
    const perSampleCorrect = [];
    const yTrue = [];
    const yPred = [];
    let seenTotal = 0;
    let seenCorrect = 0;
    let unseenTotal = 0;
    let unseenCorrect = 0;
    let weightedSum = 0;
    let weightTotal = 0;
    const depthMap = new Map();
    const typeMap = new Map();
    for (const sample of samples) {
        const rec = predMap.get(sample.id);
        const normTruth = normalizePredictionString(sample.groundTruth);
        const normPred = rec && rec.parsedValid ? normalizePredictionString(rec.predicted) : '__MISSING_OR_INVALID__';
        const isCorrect = Boolean(rec && rec.parsedValid && normPred === normTruth);
        perSampleCorrect.push(isCorrect);
        yTrue.push(normTruth);
        yPred.push(normPred);
        if (sample.split === 'train') {
            seenTotal++;
            if (isCorrect)
                seenCorrect++;
        }
        else {
            unseenTotal++;
            if (isCorrect)
                unseenCorrect++;
        }
        const w = Math.max(1, sample.depth);
        weightTotal += w;
        if (isCorrect)
            weightedSum += w;
        const dEntry = depthMap.get(sample.depth) ?? { total: 0, correct: 0 };
        dEntry.total++;
        if (isCorrect)
            dEntry.correct++;
        depthMap.set(sample.depth, dEntry);
        const tEntry = typeMap.get(sample.compositionType) ?? { total: 0, correct: 0 };
        tEntry.total++;
        if (isCorrect)
            tEntry.correct++;
        typeMap.set(sample.compositionType, tEntry);
    }
    const totalCorrect = perSampleCorrect.filter(Boolean).length;
    const overallAccuracy = samples.length > 0 ? totalCorrect / samples.length : 0;
    const unseenAccuracy = unseenTotal > 0 ? unseenCorrect / unseenTotal : overallAccuracy;
    const seenAccuracy = seenTotal > 0 ? seenCorrect / seenTotal : unseenAccuracy;
    const generalizationGap = seenTotal > 0 && unseenTotal > 0 ? seenAccuracy - unseenAccuracy : 0;
    const complexityAdjustedAccuracy = weightTotal > 0 ? weightedSum / weightTotal : 0;
    const compositionalTransferRate = seenTotal > 0 && seenAccuracy > 1e-6 ? unseenAccuracy / seenAccuracy : unseenAccuracy;
    const byDepth = Array.from(depthMap.entries())
        .sort((a, b) => a[0] - b[0])
        .map(([depth, stat]) => ({
        depth,
        total: stat.total,
        correct: stat.correct,
        accuracy: stat.total > 0 ? stat.correct / stat.total : 0,
    }));
    const byType = Array.from(typeMap.entries()).map(([type, stat]) => ({
        type,
        total: stat.total,
        correct: stat.correct,
        accuracy: stat.total > 0 ? stat.correct / stat.total : 0,
    }));
    const metrics = computeClassificationMetrics(yTrue, yPred);
    const errors = classifyErrors(samples, predMap);
    let multiRunVariance;
    if (multiRunSets && multiRunSets.length > 1) {
        const runAccs = multiRunSets.map((runPreds) => {
            const m = new Map(runPreds.map((r) => [r.sampleId, r]));
            let c = 0;
            for (const s of samples) {
                const p = m.get(s.id);
                if (p && p.parsedValid && normalizePredictionString(p.predicted) === normalizePredictionString(s.groundTruth)) {
                    c++;
                }
            }
            return samples.length > 0 ? c / samples.length : 0;
        });
        const meanAcc = runAccs.reduce((a, b) => a + b, 0) / runAccs.length;
        const variance = runAccs.reduce((acc, val) => acc + (val - meanAcc) ** 2, 0) / Math.max(1, runAccs.length - 1);
        multiRunVariance = {
            runs: runAccs.length,
            meanAccuracy: meanAcc,
            stdDev: Math.sqrt(variance),
            minAccuracy: Math.min(...runAccs),
            maxAccuracy: Math.max(...runAccs),
        };
    }
    return {
        id: `eval_${model.id}_${Date.now()}`,
        model,
        datasetId,
        datasetHash,
        protocolVersion: EVALUATION_PROTOCOL_VERSION,
        timestamp: new Date().toISOString(),
        isDemonstration: model.isDemonstration || predictions.some((p) => p.isDemonstration),
        predictions,
        perSampleCorrect,
        seenAccuracy,
        unseenAccuracy,
        overallAccuracy,
        generalizationGap,
        complexityAdjustedAccuracy,
        compositionalTransferRate,
        byDepth,
        byType,
        metrics,
        errors,
        multiRunVariance,
    };
}
