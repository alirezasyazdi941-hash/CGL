import { buildManualComposition } from './engines-composition.js';
import { SeededRNG } from './engines-prng.js';
import { normalizePredictionString } from './engines-systematicity.js';
/**
 * Generates a controlled attribute-object binding experiment (e.g., Red Car, Blue Bicycle -> Blue Car, Red Bicycle)
 * plus multi-attribute and cross-object interference pairs.
 */
export function generateAttributeBindingDataset(params) {
    const rng = new SeededRNG(params.seed);
    const attributes = params.attributes ?? ['Red', 'Blue', 'Amber', 'Chrome', 'Obsidian'];
    const objects = params.objects ?? ['Car', 'Bicycle', 'Prism', 'Sphere', 'Vessel'];
    const train = [];
    const test = [];
    // Latin-square / diagonal split guarantees every attribute and every object appears in train,
    // while off-diagonal combinations are strictly held out in test.
    for (let i = 0; i < objects.length; i++) {
        for (let j = 0; j < attributes.length; j++) {
            const sample = buildManualComposition({
                type: 'simple',
                attribute1: attributes[j],
                object1: objects[i],
                depth: 1,
                seed: params.seed,
            });
            sample.id = `bind_${i}_${j}_${sample.canonicalHash}`;
            if (i === j || (i + 1) % objects.length === j) {
                sample.split = 'train';
                sample.scenario = undefined;
                train.push(sample);
            }
            else {
                sample.split = 'test';
                sample.scenario = 'novel_combination';
                test.push(sample);
            }
        }
    }
    if (params.includeMultiAttribute) {
        for (let k = 0; k < 10; k++) {
            const a1 = rng.pick(attributes);
            const a2 = attributes[(attributes.indexOf(a1) + 1) % attributes.length];
            const o1 = rng.pick(objects);
            const o2 = objects[(objects.indexOf(o1) + 1) % objects.length];
            const interferenceSample = buildManualComposition({
                type: 'object_relation',
                attribute1: a1,
                attribute2: a2,
                object1: o1,
                object2: o2,
                relation: 'near',
                depth: 3,
                seed: params.seed,
            });
            interferenceSample.id = `bind_multi_${k}_${interferenceSample.canonicalHash}`;
            interferenceSample.split = k < 4 ? 'train' : 'test';
            interferenceSample.scenario = k < 4 ? undefined : 'novel_combination';
            if (k < 4)
                train.push(interferenceSample);
            else
                test.push(interferenceSample);
        }
    }
    return { train, test, attributes, objects };
}
function extractAttrObjectPairs(groundTruthOrPred) {
    const pairs = [];
    // Matches ENTITY:Car|ATTR:Red or Red:Car inside REL(...)
    const entityAttrMatch = groundTruthOrPred.match(/ENTITY:([^|]+)\|ATTR(?:S)?:([^|]+)/);
    if (entityAttrMatch) {
        const obj = entityAttrMatch[1].trim();
        const attrs = entityAttrMatch[2].split('+').map((s) => s.trim());
        for (const attr of attrs)
            pairs.push({ attr, obj });
        return pairs;
    }
    const colonPairs = groundTruthOrPred.match(/([A-Za-z0-9_]+):([A-Za-z0-9_]+)/g);
    if (colonPairs) {
        for (const cp of colonPairs) {
            const [left, right] = cp.split(':');
            if (left !== 'REL' && left !== 'STEP1' && left !== 'STEP2' && left !== 'HIER' && left !== 'CTX' && left !== 'MREL') {
                pairs.push({ attr: left, obj: right });
            }
        }
    }
    return pairs;
}
export function analyzeAttributeBinding(samples, predictions) {
    const predMap = new Map(predictions.map((p) => [p.sampleId, p]));
    let totalPairs = 0;
    let exactBindings = 0;
    let swapErrorCount = 0;
    let misassignmentCount = 0;
    let partialRecognitionCount = 0;
    const attrTotals = new Map();
    const confusionCounts = new Map();
    const depthPerf = new Map();
    const diagnosticCases = [];
    for (const sample of samples) {
        const predRec = predMap.get(sample.id);
        const predStr = predRec && predRec.parsedValid ? normalizePredictionString(predRec.predicted) : '';
        const truthStr = normalizePredictionString(sample.groundTruth);
        const truthPairs = extractAttrObjectPairs(truthStr);
        const predPairs = extractAttrObjectPairs(predStr);
        if (truthPairs.length === 0)
            continue;
        totalPairs++;
        const exact = predStr === truthStr;
        const dStat = depthPerf.get(sample.depth) ?? { total: 0, correct: 0 };
        dStat.total++;
        if (exact)
            dStat.correct++;
        depthPerf.set(sample.depth, dStat);
        for (const tp of truthPairs) {
            const st = attrTotals.get(tp.attr) ?? { total: 0, correct: 0 };
            st.total++;
            if (exact)
                st.correct++;
            attrTotals.set(tp.attr, st);
        }
        let diagnosis = 'other_error';
        if (exact) {
            exactBindings++;
            diagnosis = 'exact';
        }
        else if (truthPairs.length >= 2 && predPairs.length >= 2) {
            const swapped = truthPairs[0].attr === predPairs[1]?.attr &&
                truthPairs[1].attr === predPairs[0]?.attr &&
                truthPairs[0].obj === predPairs[0]?.obj &&
                truthPairs[1].obj === predPairs[1]?.obj;
            if (swapped) {
                swapErrorCount++;
                diagnosis = 'swapped';
            }
            else if (predPairs.some((pp) => truthPairs.some((tp) => tp.obj === pp.obj && tp.attr !== pp.attr))) {
                misassignmentCount++;
                diagnosis = 'misassigned';
            }
            else {
                partialRecognitionCount++;
                diagnosis = 'partial_structure';
            }
        }
        else if (truthPairs.length === 1 && predPairs.length >= 1) {
            if (predPairs[0].obj === truthPairs[0].obj && predPairs[0].attr !== truthPairs[0].attr) {
                misassignmentCount++;
                diagnosis = 'misassigned';
            }
            else if (predPairs[0].attr === truthPairs[0].attr && predPairs[0].obj !== truthPairs[0].obj) {
                partialRecognitionCount++;
                diagnosis = 'partial_structure';
            }
        }
        if (!exact && truthPairs.length > 0 && predPairs.length > 0) {
            for (let idx = 0; idx < truthPairs.length; idx++) {
                const exp = truthPairs[idx].attr;
                const got = predPairs[idx]?.attr ?? 'MISSING';
                if (exp !== got) {
                    const key = `${exp}|||${got}`;
                    confusionCounts.set(key, (confusionCounts.get(key) ?? 0) + 1);
                }
            }
        }
        diagnosticCases.push({
            sampleId: sample.id,
            expression: sample.expression,
            groundTruth: sample.groundTruth,
            predicted: predRec?.predicted ?? '(missing)',
            diagnosis,
        });
    }
    const bindingAccuracy = totalPairs > 0 ? exactBindings / totalPairs : 0;
    const bindingErrorRate = 1 - bindingAccuracy;
    const attrConsistencies = Array.from(attrTotals.values()).map((v) => (v.total > 0 ? v.correct / v.total : 0));
    const attributeConsistency = attrConsistencies.length > 0 ? attrConsistencies.reduce((a, b) => a + b, 0) / attrConsistencies.length : 0;
    const unseenSamples = samples.filter((s) => s.split === 'test');
    const unseenCorrect = unseenSamples.filter((s) => {
        const p = predMap.get(s.id);
        return p && p.parsedValid && normalizePredictionString(p.predicted) === normalizePredictionString(s.groundTruth);
    }).length;
    const crossCombinationAccuracy = unseenSamples.length > 0 ? unseenCorrect / unseenSamples.length : bindingAccuracy;
    // Linear slope of accuracy over depth
    const depthPoints = Array.from(depthPerf.entries())
        .sort((a, b) => a[0] - b[0])
        .map(([d, s]) => ({ x: d, y: s.total > 0 ? s.correct / s.total : 0 }));
    let complexityDegradationSlope = 0;
    if (depthPoints.length >= 2) {
        const meanX = depthPoints.reduce((a, p) => a + p.x, 0) / depthPoints.length;
        const meanY = depthPoints.reduce((a, p) => a + p.y, 0) / depthPoints.length;
        const num = depthPoints.reduce((a, p) => a + (p.x - meanX) * (p.y - meanY), 0);
        const den = depthPoints.reduce((a, p) => a + (p.x - meanX) ** 2, 0);
        complexityDegradationSlope = den > 0 ? num / den : 0;
    }
    const confusionPairs = Array.from(confusionCounts.entries())
        .map(([key, count]) => {
        const [expectedAttr, predictedAttr] = key.split('|||');
        return { expectedAttr, predictedAttr, count };
    })
        .sort((a, b) => b.count - a.count);
    return {
        totalPairs,
        bindingAccuracy,
        bindingErrorRate,
        attributeConsistency,
        crossCombinationAccuracy,
        swapErrorCount,
        misassignmentCount,
        partialRecognitionCount,
        complexityDegradationSlope,
        confusionPairs,
        diagnosticCases,
    };
}
