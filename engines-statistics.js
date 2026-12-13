import { SeededRNG } from './engines-prng.js';
/** Complementary error function approximation (Abramowitz & Stegun 7.1.26, max error 1.5e-7) */
function erfcApprox(x) {
    const z = Math.abs(x);
    const t = 1 / (1 + 0.5 * z);
    const ans = t *
        Math.exp(-z * z -
            1.26551223 +
            t *
                (1.00002368 +
                    t *
                        (0.37409196 +
                            t *
                                (0.09678418 +
                                    t *
                                        (-0.18628806 +
                                            t *
                                                (0.27886807 +
                                                    t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
    return x >= 0 ? ans : 2 - ans;
}
/** 1-df Chi-Square survival function P(X >= chi2) = erfc(sqrt(chi2 / 2)) */
function chiSquare1DofPValue(chi2) {
    if (chi2 <= 0)
        return 1;
    return Math.min(1, Math.max(0, erfcApprox(Math.sqrt(chi2 / 2))));
}
function logBinomCoeff(n, k) {
    if (k < 0 || k > n)
        return -Infinity;
    let res = 0;
    for (let i = 1; i <= k; i++) {
        res += Math.log(n - k + i) - Math.log(i);
    }
    return res;
}
function exactBinomialTwoSidedP(k, n) {
    const m = Math.min(k, n - k);
    let sum = 0;
    const logHalfN = n * Math.log(0.5);
    for (let i = 0; i <= m; i++) {
        sum += Math.exp(logBinomCoeff(n, i) + logHalfN);
    }
    return Math.min(1, 2 * sum);
}
export function computeClassificationMetrics(yTrue, yPred) {
    const n = yTrue.length;
    if (n === 0) {
        return {
            accuracy: 0,
            precision: 0,
            recall: 0,
            macroF1: 0,
            microF1: 0,
            balancedAccuracy: 0,
            specificity: 0,
            confusionMatrix: { labels: [], matrix: [] },
        };
    }
    let exactMatches = 0;
    const freq = new Map();
    for (let i = 0; i < n; i++) {
        if (yTrue[i] === yPred[i])
            exactMatches++;
        freq.set(yTrue[i], (freq.get(yTrue[i]) ?? 0) + 1);
    }
    const accuracy = exactMatches / n;
    // Use all unique true labels for exact macro/micro calculations
    const allTrueLabels = Array.from(freq.keys());
    let sumPrecision = 0;
    let sumRecall = 0;
    let sumF1 = 0;
    let sumSpec = 0;
    let totalTP = 0;
    let totalFP = 0;
    let totalFN = 0;
    for (const label of allTrueLabels) {
        let tp = 0;
        let fp = 0;
        let fn = 0;
        let tn = 0;
        for (let i = 0; i < n; i++) {
            const t = yTrue[i] === label;
            const p = yPred[i] === label;
            if (t && p)
                tp++;
            else if (!t && p)
                fp++;
            else if (t && !p)
                fn++;
            else
                tn++;
        }
        totalTP += tp;
        totalFP += fp;
        totalFN += fn;
        const prec = tp + fp > 0 ? tp / (tp + fp) : 0;
        const rec = tp + fn > 0 ? tp / (tp + fn) : 0;
        const f1 = prec + rec > 0 ? (2 * prec * rec) / (prec + rec) : 0;
        const spec = tn + fp > 0 ? tn / (tn + fp) : 0;
        sumPrecision += prec;
        sumRecall += rec;
        sumF1 += f1;
        sumSpec += spec;
    }
    const L = Math.max(1, allTrueLabels.length);
    const precision = sumPrecision / L;
    const recall = sumRecall / L;
    const macroF1 = sumF1 / L;
    const balancedAccuracy = recall;
    const specificity = sumSpec / L;
    const microPrec = totalTP + totalFP > 0 ? totalTP / (totalTP + totalFP) : 0;
    const microRec = totalTP + totalFN > 0 ? totalTP / (totalTP + totalFN) : 0;
    const microF1 = microPrec + microRec > 0 ? (2 * microPrec * microRec) / (microPrec + microRec) : 0;
    // Compact matrix for up to 8 most frequent classes + OTHER
    const sortedLabels = Array.from(freq.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 7)
        .map(([lbl]) => lbl);
    const hasOther = allTrueLabels.length > sortedLabels.length || yPred.some((p) => !sortedLabels.includes(p));
    const cmLabels = hasOther ? [...sortedLabels, 'OTHER'] : sortedLabels;
    const cmIdx = new Map(cmLabels.map((l, idx) => [l, idx]));
    const matrix = Array.from({ length: cmLabels.length }, () => Array(cmLabels.length).fill(0));
    for (let i = 0; i < n; i++) {
        const ti = cmIdx.get(yTrue[i]) ?? cmIdx.get('OTHER');
        const pi = cmIdx.get(yPred[i]) ?? cmIdx.get('OTHER');
        matrix[ti][pi]++;
    }
    return {
        accuracy,
        precision,
        recall,
        macroF1,
        microF1,
        balancedAccuracy,
        specificity,
        confusionMatrix: { labels: cmLabels, matrix },
    };
}
export function bootstrapConfidenceInterval(params) {
    const { outcomes, resamples = 1000, confidenceLevel = 0.95, seed = 2026 } = params;
    const n = outcomes.length;
    if (n === 0) {
        return {
            estimate: 0,
            lower: 0,
            upper: 0,
            standardError: 0,
            confidenceLevel,
            resamples,
            seed,
        };
    }
    const estimate = outcomes.filter(Boolean).length / n;
    const rng = new SeededRNG(seed);
    const means = new Array(resamples);
    for (let b = 0; b < resamples; b++) {
        let hits = 0;
        for (let i = 0; i < n; i++) {
            if (outcomes[rng.int(0, n - 1)])
                hits++;
        }
        means[b] = hits / n;
    }
    means.sort((a, b) => a - b);
    const alpha = 1 - confidenceLevel;
    const loIdx = Math.max(0, Math.floor((alpha / 2) * (resamples - 1)));
    const hiIdx = Math.min(resamples - 1, Math.ceil((1 - alpha / 2) * (resamples - 1)));
    const meanBoot = means.reduce((a, b) => a + b, 0) / resamples;
    const variance = means.reduce((acc, m) => acc + (m - meanBoot) ** 2, 0) / Math.max(1, resamples - 1);
    return {
        estimate,
        lower: means[loIdx],
        upper: means[hiIdx],
        standardError: Math.sqrt(variance),
        confidenceLevel,
        resamples,
        seed,
    };
}
export function pairedBootstrapTest(params) {
    const { aCorrect, bCorrect, resamples = 1000, seed = 2026 } = params;
    const n = aCorrect.length;
    if (n !== bCorrect.length || n < 5) {
        return {
            applicable: false,
            reasonIfNotApplicable: n !== bCorrect.length
                ? 'Paired bootstrap requires identical sample lengths.'
                : 'Sample size N < 5 is too small for reliable bootstrap resampling.',
            deltaAccuracy: 0,
            ciLower: 0,
            ciUpper: 0,
            pValueTwoSided: 1,
            resamples,
            seed,
        };
    }
    let sumA = 0;
    let sumB = 0;
    for (let i = 0; i < n; i++) {
        if (aCorrect[i])
            sumA++;
        if (bCorrect[i])
            sumB++;
    }
    const observedDiff = (sumA - sumB) / n;
    const rng = new SeededRNG(seed);
    const diffs = new Array(resamples);
    let extremeCount = 0;
    for (let b = 0; b < resamples; b++) {
        let diffHits = 0;
        for (let i = 0; i < n; i++) {
            const idx = rng.int(0, n - 1);
            diffHits += (aCorrect[idx] ? 1 : 0) - (bCorrect[idx] ? 1 : 0);
        }
        const d = diffHits / n;
        diffs[b] = d;
        // Center at 0 under H0 by subtracting observedDiff
        const centered = d - observedDiff;
        if (Math.abs(centered) >= Math.abs(observedDiff)) {
            extremeCount++;
        }
    }
    diffs.sort((a, b) => a - b);
    const loIdx = Math.floor(0.025 * (resamples - 1));
    const hiIdx = Math.ceil(0.975 * (resamples - 1));
    const pValueTwoSided = (extremeCount + 1) / (resamples + 1);
    return {
        applicable: true,
        deltaAccuracy: observedDiff,
        ciLower: diffs[loIdx],
        ciUpper: diffs[hiIdx],
        pValueTwoSided: Math.min(1, pValueTwoSided),
        resamples,
        seed,
    };
}
export function mcnemarTest(aCorrect, bCorrect) {
    if (aCorrect.length !== bCorrect.length || aCorrect.length === 0) {
        return {
            applicable: false,
            reasonIfNotApplicable: 'McNemar test requires paired non-empty binary outcomes of equal length.',
            n: 0,
            bothCorrect: 0,
            aOnlyCorrect: 0,
            bOnlyCorrect: 0,
            bothIncorrect: 0,
            method: 'none',
            statistic: null,
            pValue: null,
            oddsRatio: null,
        };
    }
    let bothCorrect = 0;
    let aOnlyCorrect = 0; // b
    let bOnlyCorrect = 0; // c
    let bothIncorrect = 0;
    for (let i = 0; i < aCorrect.length; i++) {
        const a = aCorrect[i];
        const b = bCorrect[i];
        if (a && b)
            bothCorrect++;
        else if (a && !b)
            aOnlyCorrect++;
        else if (!a && b)
            bOnlyCorrect++;
        else
            bothIncorrect++;
    }
    const discordant = aOnlyCorrect + bOnlyCorrect;
    if (discordant === 0) {
        return {
            applicable: false,
            reasonIfNotApplicable: 'Zero discordant pairs (b + c = 0): both models agree on every item.',
            n: aCorrect.length,
            bothCorrect,
            aOnlyCorrect,
            bOnlyCorrect,
            bothIncorrect,
            method: 'none',
            statistic: null,
            pValue: null,
            oddsRatio: null,
        };
    }
    const oddsRatio = bOnlyCorrect > 0 ? aOnlyCorrect / bOnlyCorrect : Infinity;
    if (discordant < 25) {
        const pValue = exactBinomialTwoSidedP(aOnlyCorrect, discordant);
        return {
            applicable: true,
            n: aCorrect.length,
            bothCorrect,
            aOnlyCorrect,
            bOnlyCorrect,
            bothIncorrect,
            method: 'exact_binomial',
            statistic: Math.min(aOnlyCorrect, bOnlyCorrect),
            pValue,
            oddsRatio,
        };
    }
    const num = Math.max(0, Math.abs(aOnlyCorrect - bOnlyCorrect) - 1);
    const chi2 = (num * num) / discordant;
    const pValue = chiSquare1DofPValue(chi2);
    return {
        applicable: true,
        n: aCorrect.length,
        bothCorrect,
        aOnlyCorrect,
        bOnlyCorrect,
        bothIncorrect,
        method: 'chi_square_edwards',
        statistic: chi2,
        pValue,
        oddsRatio,
    };
}
export function permutationTest(params) {
    const { aCorrect, bCorrect, permutations = 1000, seed = 2026 } = params;
    const n = aCorrect.length;
    if (n !== bCorrect.length || n < 5) {
        return {
            applicable: false,
            reasonIfNotApplicable: 'Paired permutation test requires equal-length arrays with N >= 5.',
            observedDiff: 0,
            pValueTwoSided: 1,
            permutations,
            seed,
        };
    }
    const diffs = new Int8Array(n);
    let sumDiff = 0;
    for (let i = 0; i < n; i++) {
        const d = (aCorrect[i] ? 1 : 0) - (bCorrect[i] ? 1 : 0);
        diffs[i] = d;
        sumDiff += d;
    }
    const observedDiff = sumDiff / n;
    const absObs = Math.abs(observedDiff);
    const rng = new SeededRNG(seed);
    let extreme = 0;
    for (let p = 0; p < permutations; p++) {
        let s = 0;
        for (let i = 0; i < n; i++) {
            if (diffs[i] !== 0) {
                s += rng.next() < 0.5 ? diffs[i] : -diffs[i];
            }
        }
        if (Math.abs(s / n) >= absObs - 1e-12) {
            extreme++;
        }
    }
    return {
        applicable: true,
        observedDiff,
        pValueTwoSided: (extreme + 1) / (permutations + 1),
        permutations,
        seed,
    };
}
export function cohensH(p1, p2) {
    const clampP = (p) => Math.min(1, Math.max(0, p));
    return 2 * Math.asin(Math.sqrt(clampP(p1))) - 2 * Math.asin(Math.sqrt(clampP(p2)));
}
/**
 * Step-down Holm-Bonferroni multiple comparison correction.
 * Guarantees monotonicity: adjusted p-values are non-decreasing in sorted raw-p order.
 */
export function holmBonferroniCorrection(items, alpha = 0.05) {
    const m = items.length;
    if (m === 0)
        return [];
    const sorted = [...items].sort((a, b) => a.rawPValue - b.rawPValue);
    const results = [];
    let runningMax = 0;
    let rejectedSoFar = true;
    for (let i = 0; i < m; i++) {
        const raw = Math.min(1, Math.max(0, sorted[i].rawPValue));
        const stepMultiplier = m - i;
        const candidate = Math.min(1, raw * stepMultiplier);
        const adjusted = Math.max(runningMax, candidate);
        runningMax = adjusted;
        const threshold = alpha / stepMultiplier;
        if (raw > threshold) {
            rejectedSoFar = false;
        }
        results.push({
            comparisonId: sorted[i].comparisonId,
            label: sorted[i].label,
            rawPValue: raw,
            adjustedPValue: adjusted,
            alpha,
            significant: rejectedSoFar && adjusted <= alpha,
            rank: i + 1,
        });
    }
    return results;
}
export function generateSingleModelStatisticalReport(evalRun, alpha = 0.05, resamples = 1000) {
    const n = evalRun.perSampleCorrect.length;
    const bootstrapCI = bootstrapConfidenceInterval({
        outcomes: evalRun.perSampleCorrect,
        resamples,
        confidenceLevel: 1 - alpha,
        seed: 2026,
    });
    const assumptionNotes = [];
    let assumptionsSatisfied = true;
    if (n < 30) {
        assumptionsSatisfied = false;
        assumptionNotes.push(`Sample size N=${n} < 30: percentile bootstrap intervals may be wide or discrete; avoid strong asymptotic claims.`);
    }
    else {
        assumptionNotes.push(`Sample size N=${n} satisfies minimal bootstrap stability (>= 30).`);
    }
    if (evalRun.isDemonstration) {
        assumptionNotes.push('Input predictions are tagged DEMONSTRATION; inferential estimates illustrate pipeline mechanics only.');
    }
    const hVsChance = cohensH(evalRun.overallAccuracy, 0.5);
    return {
        unitOfAnalysis: 'Individual compositional test item (binary exact semantic match)',
        nullHypothesis: 'H0: Model accuracy equals baseline/reference accuracy without systematic compositional advantage.',
        alpha,
        samplingMethod: 'Non-parametric percentile bootstrap resampling over fixed test items (B=' + resamples + ')',
        sampleSize: n,
        assumptionsSatisfied,
        assumptionNotes,
        bootstrapCI,
        cohensH: hVsChance,
        practicalSignificanceNote: Math.abs(hVsChance) < 0.2
            ? 'Small effect magnitude (|h| < 0.20): statistical significance alone does not imply meaningful compositional mastery.'
            : Math.abs(hVsChance) < 0.5
                ? 'Medium effect magnitude (0.20 <= |h| < 0.50); inspect generalization gap and depth curves before drawing conclusions.'
                : 'Large effect magnitude (|h| >= 0.50); verify split integrity and absence of leakage.',
    };
}
