import { sha256Hex, SeededRNG } from './engines-prng.js';
function tokenizeExpression(expr) {
    return expr
        .toLowerCase()
        .replace(/[^a-z0-9_]+/g, ' ')
        .trim()
        .split(/\s+/)
        .filter(Boolean);
}
export function jaccardSimilarity(aTokens, bTokens) {
    const setA = new Set(aTokens);
    const setB = new Set(bTokens);
    if (setA.size === 0 && setB.size === 0)
        return 1;
    let inter = 0;
    for (const t of setA) {
        if (setB.has(t))
            inter++;
    }
    const union = setA.size + setB.size - inter;
    return union > 0 ? inter / union : 0;
}
export function validateSplitIntegrity(params) {
    const { train, test, strategy, scenario } = params;
    const warnings = [];
    const trainHashes = new Set(train.map((s) => s.canonicalHash));
    let exactOverlapCount = 0;
    for (const s of test) {
        if (trainHashes.has(s.canonicalHash))
            exactOverlapCount++;
    }
    if (exactOverlapCount > 0) {
        warnings.push(`Exact canonical overlap detected: ${exactOverlapCount} test samples appear in train.`);
    }
    // Near-duplicate check via token Jaccard similarity (excluding identical length-2 simple swaps)
    const nearDuplicatePairs = [];
    const trainTokCache = train.map((s) => ({ id: s.id, hash: s.canonicalHash, tokens: tokenizeExpression(s.expression) }));
    const testTokCache = test.map((s) => ({ id: s.id, hash: s.canonicalHash, tokens: tokenizeExpression(s.expression) }));
    for (const te of testTokCache) {
        for (const tr of trainTokCache) {
            if (te.hash === tr.hash)
                continue;
            const sim = jaccardSimilarity(tr.tokens, te.tokens);
            if (sim >= 0.88 && te.tokens.length >= 4) {
                nearDuplicatePairs.push({ trainId: tr.id, testId: te.id, similarity: Number(sim.toFixed(3)) });
                if (nearDuplicatePairs.length >= 12)
                    break;
            }
        }
        if (nearDuplicatePairs.length >= 12)
            break;
    }
    const trainPrimitives = new Set();
    const trainRelations = new Set();
    const trainDepths = new Set();
    for (const s of train) {
        s.primitives.forEach((p) => trainPrimitives.add(p));
        s.relationsUsed.forEach((r) => trainRelations.add(r));
        trainDepths.add(s.depth);
    }
    let unseenPrimitiveTokens = 0;
    let totalTestPrimRefs = 0;
    let unseenRelationCount = 0;
    let unseenDepthCount = 0;
    for (const s of test) {
        for (const p of s.primitives) {
            totalTestPrimRefs++;
            if (!trainPrimitives.has(p))
                unseenPrimitiveTokens++;
        }
        for (const r of s.relationsUsed) {
            if (!trainRelations.has(r))
                unseenRelationCount++;
        }
        if (!trainDepths.has(s.depth))
            unseenDepthCount++;
    }
    const seenPrimitivesInTestRatio = totalTestPrimRefs > 0 ? (totalTestPrimRefs - unseenPrimitiveTokens) / totalTestPrimRefs : 1;
    if (strategy === 'random_baseline') {
        warnings.push('Random splitting does not enforce compositional holdout and can leak combination patterns or over-estimate generalization.');
    }
    if (train.length === 0 || test.length === 0) {
        warnings.push('Train or test split is empty.');
    }
    // Scenario verification
    let scenarioMatch = true;
    let scenarioExplanation = '';
    switch (scenario) {
        case 'novel_combination':
            scenarioMatch = exactOverlapCount === 0 && seenPrimitivesInTestRatio >= 0.8;
            scenarioExplanation = scenarioMatch
                ? 'All/most primitives appear in train while exact target compositions are held out.'
                : 'Mismatch: too many unseen primitives or exact overlap breaks Novel Combination condition.';
            break;
        case 'novel_component':
            scenarioMatch = exactOverlapCount === 0 && unseenPrimitiveTokens > 0;
            scenarioExplanation = scenarioMatch
                ? 'Held-out atomic components appear in test without exact overlap.'
                : 'Mismatch: test set contains no novel primitive components.';
            break;
        case 'novel_relation':
            scenarioMatch = exactOverlapCount === 0 && unseenRelationCount > 0;
            scenarioExplanation = scenarioMatch
                ? 'Unseen or inverted relation predicates are isolated in test.'
                : 'Mismatch: all test relations were already observed in train.';
            break;
        case 'novel_structure':
            scenarioMatch = exactOverlapCount === 0 && unseenDepthCount > 0;
            scenarioExplanation = scenarioMatch
                ? 'Test set includes structural depths/topologies unseen in train.'
                : 'Mismatch: test structural depths overlap completely with train.';
            break;
        case 'novel_component_and_structure':
            scenarioMatch = exactOverlapCount === 0 && unseenPrimitiveTokens > 0 && unseenDepthCount > 0;
            scenarioExplanation = scenarioMatch
                ? 'Both unseen components and unseen structural depths appear in test.'
                : 'Mismatch: requires both novel components and novel structural depth.';
            break;
    }
    if (!scenarioMatch)
        warnings.push(scenarioExplanation);
    let leakageRisk = 'NONE';
    if (exactOverlapCount > 0)
        leakageRisk = 'CRITICAL';
    else if (strategy === 'random_baseline')
        leakageRisk = 'HIGH';
    else if (nearDuplicatePairs.length > 3)
        leakageRisk = 'MODERATE';
    else if (nearDuplicatePairs.length > 0 || !scenarioMatch)
        leakageRisk = 'LOW';
    return {
        valid: exactOverlapCount === 0 && train.length > 0 && test.length > 0,
        strategy,
        scenario,
        trainCount: train.length,
        testCount: test.length,
        exactOverlapCount,
        nearDuplicatePairs,
        unseenPrimitiveCount: unseenPrimitiveTokens,
        seenPrimitivesInTestRatio,
        unseenRelationCount,
        unseenDepthCount,
        leakageRisk,
        warnings,
        scenarioMatch,
        scenarioExplanation,
    };
}
export async function buildControlledSplit(params) {
    const rng = new SeededRNG(params.seed);
    const trainRatio = params.trainRatio ?? 0.65;
    const deduped = [];
    const seenCanon = new Set();
    for (const s of params.samples) {
        if (!seenCanon.has(s.canonicalHash)) {
            seenCanon.add(s.canonicalHash);
            deduped.push({ ...s });
        }
    }
    const shuffled = rng.shuffle(deduped);
    let train = [];
    let test = [];
    if (params.strategy === 'structural') {
        const depths = Array.from(new Set(shuffled.map((s) => s.depth))).sort((a, b) => a - b);
        const cutoff = depths.length > 1 ? depths[Math.max(0, Math.floor(depths.length * 0.5) - 1)] : 2;
        for (const s of shuffled) {
            if (s.depth <= cutoff) {
                s.split = 'train';
                train.push(s);
            }
            else {
                s.split = 'test';
                s.scenario = params.scenario;
                test.push(s);
            }
        }
        if (test.length === 0 || train.length === 0) {
            const splitIdx = Math.max(1, Math.floor(shuffled.length * trainRatio));
            train = shuffled.slice(0, splitIdx).map((s) => ({ ...s, split: 'train' }));
            test = shuffled.slice(splitIdx).map((s) => ({ ...s, split: 'test', scenario: params.scenario }));
        }
    }
    else if (params.strategy === 'relation') {
        const allRels = Array.from(new Set(shuffled.flatMap((s) => s.relationsUsed)));
        const heldOutRel = allRels.length > 1 ? allRels[allRels.length - 1] : null;
        for (const s of shuffled) {
            if (heldOutRel && s.relationsUsed.includes(heldOutRel)) {
                s.split = 'test';
                s.scenario = 'novel_relation';
                test.push(s);
            }
            else {
                s.split = 'train';
                train.push(s);
            }
        }
        if (test.length < Math.max(2, Math.floor(shuffled.length * 0.2))) {
            const need = Math.floor(shuffled.length * (1 - trainRatio));
            const extras = train.splice(Math.max(1, train.length - need));
            for (const ex of extras) {
                ex.split = 'test';
                ex.scenario = params.scenario;
                test.push(ex);
            }
        }
    }
    else if (params.strategy === 'component') {
        const allPrims = Array.from(new Set(shuffled.flatMap((s) => s.primitives)));
        const heldOutPrim = allPrims[allPrims.length - 1];
        for (const s of shuffled) {
            if (heldOutPrim && s.primitives.includes(heldOutPrim)) {
                s.split = 'test';
                s.scenario = 'novel_component';
                test.push(s);
            }
            else {
                s.split = 'train';
                train.push(s);
            }
        }
        if (test.length === 0 || train.length === 0) {
            const splitIdx = Math.max(1, Math.floor(shuffled.length * trainRatio));
            train = shuffled.slice(0, splitIdx).map((s) => ({ ...s, split: 'train' }));
            test = shuffled.slice(splitIdx).map((s) => ({ ...s, split: 'test', scenario: params.scenario }));
        }
    }
    else if (params.strategy === 'composition') {
        // Ensure maximum primitive coverage in train before filling test with novel combinations
        const coveredPrims = new Set();
        const targetTrainSize = Math.max(1, Math.floor(shuffled.length * trainRatio));
        const remaining = [];
        for (const s of shuffled) {
            const introducesNew = s.primitives.some((p) => !coveredPrims.has(p));
            if (train.length < targetTrainSize && introducesNew) {
                s.split = 'train';
                s.primitives.forEach((p) => coveredPrims.add(p));
                train.push(s);
            }
            else {
                remaining.push(s);
            }
        }
        for (const s of remaining) {
            if (train.length < targetTrainSize) {
                s.split = 'train';
                train.push(s);
            }
            else {
                s.split = 'test';
                s.scenario = params.scenario;
                test.push(s);
            }
        }
    }
    else {
        // random_baseline
        const splitIdx = Math.max(1, Math.floor(shuffled.length * trainRatio));
        train = shuffled.slice(0, splitIdx).map((s) => ({ ...s, split: 'train' }));
        test = shuffled.slice(splitIdx).map((s) => ({ ...s, split: 'test', scenario: params.scenario }));
    }
    const integrity = validateSplitIntegrity({
        train,
        test,
        strategy: params.strategy,
        scenario: params.scenario,
    });
    const datasetHash = await sha256Hex({
        strategy: params.strategy,
        train: train.map((s) => s.canonicalHash),
        test: test.map((s) => s.canonicalHash),
    });
    return {
        id: `ds_${datasetHash.slice(0, 12)}`,
        name: params.name,
        strategy: params.strategy,
        scenario: params.scenario,
        seed: params.seed,
        train,
        test,
        integrity,
        createdAt: new Date().toISOString(),
        datasetHash,
        isDemo: params.isDemo,
    };
}
