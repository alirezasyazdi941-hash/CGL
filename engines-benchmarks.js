import { buildManualComposition, generateCompositions } from './engines-composition.js';
import { sha256Hex, SeededRNG } from './engines-prng.js';
import { generateRelationalSuite } from './engines-relations.js';
import { buildControlledSplit } from './engines-splitIntegrity.js';
export const BENCHMARK_VERSION = 'cgl-bench-1.0.0';
export const BENCHMARK_SPECS = [
    {
        id: 'benchmark_a_synthetic',
        code: 'Benchmark A',
        titleEn: 'Synthetic Composition',
        titleFa: 'ترکیب مصنوعی (Synthetic Composition)',
        taskDefinitionEn: 'Bind controlled visual/symbolic attributes (color, material, size) to discrete object categories and actions, testing held-out combinations.',
        taskDefinitionFa: 'اتصال ویژگی‌های کنترل‌شده (رنگ، جنس، اندازه) به اشیا و کنش‌های گسسته و آزمون ترکیب‌های مشاهده‌نشده.',
        datasetSpecEn: 'Primitive vocabulary of 8 attributes × 8 objects × 8 actions across simple, multi-attribute, and object-relation rules.',
        datasetSpecFa: 'واژگان پایه شامل ۸ ویژگی × ۸ شیء × ۸ کنش در قالب قواعد ساده، چندویژگی و شیء-رابطه.',
        groundTruthEn: 'Canonical structured binding string: ENTITY:<obj>|ATTR:<attr> or REL:<rel>(...).',
        groundTruthFa: 'برچسب ساختاری کانونیک اتصال ویژگی به شیء یا رابطه.',
        trainTestProtocolEn: 'Composition-level split ensuring 100% primitive coverage in train while holding out target attribute-object pairs in test.',
        trainTestProtocolFa: 'تقسیم در سطح ترکیب به‌گونه‌ای که تمام اجزای پایه در آموزش دیده شوند اما زوج‌های هدف در آزمون غایب باشند.',
        difficultyLevels: ['Level 1: Atomic Pair', 'Level 2: Multi-Attribute', 'Level 3: Paired Relation'],
        evaluationMetrics: ['Novel Composition Accuracy', 'Generalization Gap', 'Binding Error Rate'],
        knownLimitationsEn: 'Controlled discrete vocabulary does not capture continuous perceptual noise or open-world ambiguity.',
        knownLimitationsFa: 'واژگان گسسته و کنترل‌شده نویز ادراکی پیوسته یا ابهام دنیای واقعی را پوشش نمی‌دهد.',
        defaultConfig: { size: 100, maxDepth: 3, seed: 2026, strategy: 'composition', scenario: 'novel_combination' },
    },
    {
        id: 'benchmark_b_relational',
        code: 'Benchmark B',
        titleEn: 'Relational Composition',
        titleFa: 'ترکیب رابطه‌ای (Relational Composition)',
        taskDefinitionEn: 'Evaluate transfer, formal inversion (above ↔ below, cause ↔ effect), and multi-hop chaining across novel entity pairs.',
        taskDefinitionFa: 'ارزیابی انتقال، وارونگی صوری (بالا ↔ پایین، علت ↔ معلول) و زنجیره‌سازی چندگامی روی موجودیت‌های جدید.',
        datasetSpecEn: '10 formal relation schemas with explicit symmetry/transitivity constraints and disjoint train/test entity pools.',
        datasetSpecFa: '۱۰ طرح‌واره صوری رابطه با قیود تقارن و تعدی و استخر موجودیت‌های مجزا در آموزش و آزمون.',
        groundTruthEn: 'Directed relation predicate REL:<relation>(arg1,arg2) verified against formal inverse rules.',
        groundTruthFa: 'گزاره رابطه‌ای جهت‌دار با بررسی تطابق وارونگی صوری.',
        trainTestProtocolEn: 'Relation-level & entity-disjoint split isolating reversal accuracy and multi-hop compositional chains.',
        trainTestProtocolFa: 'تقسیم در سطح رابطه و موجودیت مجزا برای سنجش دقت وارونگی و زنجیره‌های چندمرحله‌ای.',
        difficultyLevels: ['Level 3: Binary Relation', 'Level 4: Reversed Polarity', 'Level 5: Multi-Hop Chain'],
        evaluationMetrics: ['Relation Accuracy', 'Reversal Accuracy', 'Multi-Hop Accuracy', 'Relation Consistency'],
        knownLimitationsEn: 'Assumes crisp binary predicates without probabilistic or context-dependent spatial thresholds.',
        knownLimitationsFa: 'فرض وجود گزاره‌های دوگانی قطعی بدون آستانه‌های فضایی احتمالاتی.',
        defaultConfig: { size: 80, maxDepth: 5, seed: 3031, strategy: 'relation', scenario: 'novel_relation' },
    },
    {
        id: 'benchmark_c_linguistic',
        code: 'Benchmark C',
        titleEn: 'Natural Language Composition',
        titleFa: 'ترکیب زبان طبیعی (Natural Language Composition)',
        taskDefinitionEn: 'Parse compositional natural-language spatial and imperative commands (e.g., "Move the red object behind the blue object") into executable semantic programs.',
        taskDefinitionFa: 'تجزیه دستورهای زبانی ترکیبی (مانند: «شیء قرمز را پشت شیء آبی منتقل کن») به برنامه معنایی صوری.',
        datasetSpecEn: 'Template-free grammar expansion over spatial prepositions, modifiers, and nested clauses.',
        datasetSpecFa: 'گسترش دستوری روی حروف اضافه فضایی، قیدهای صفتی و بندهای تودرتو.',
        groundTruthEn: 'Structured semantic parse tree matching action, bound arguments, and spatial relation.',
        groundTruthFa: 'درخت تجزیه معنایی شامل کنش، آرگومان‌های متصل‌شده و رابطه فضایی.',
        trainTestProtocolEn: 'Structural & composition split testing unseen clause combinations and modifier re-attachments.',
        trainTestProtocolFa: 'تقسیم ساختاری و ترکیبی برای آزمون بندهای دیده‌نشده و بازاتصال صفات.',
        difficultyLevels: ['Level 2: Simple Clause', 'Level 4: Prepositional Nesting', 'Level 5: Conditional Command'],
        evaluationMetrics: ['Exact Semantic Match', 'Attribute Binding Error', 'Parsing Error Rate'],
        knownLimitationsEn: 'English/canonical clause patterns do not cover full idiomatic pragmatics or cross-lingual ellipsis.',
        knownLimitationsFa: 'الگوهای بند زبانی کنترل‌شده تمام کاربردهای اصطلاحی یا حذف‌های محاوره‌ای را پوشش نمی‌دهد.',
        defaultConfig: { size: 80, maxDepth: 5, seed: 4042, strategy: 'composition', scenario: 'novel_combination' },
    },
    {
        id: 'benchmark_d_visual',
        code: 'Benchmark D',
        titleEn: 'Visual Composition',
        titleFa: 'ترکیب بصری (Visual Composition)',
        taskDefinitionEn: 'Evaluate object-attribute binding and spatial relation grounding directly on rasterized pixel frames or researcher-imported real image datasets.',
        taskDefinitionFa: 'ارزیابی اتصال شیء-ویژگی و روابط فضایی مستقیماً روی فریم‌های پیکسلی یا مجموعه‌داده تصویری واقعی واردشده توسط پژوهشگر.',
        datasetSpecEn: 'Generates deterministic 256×160 raster pixel scenes (embedded Canvas PNG data URLs + exact pixel coordinates & relation ground truth) and accepts external JSON/CSV visual manifests.',
        datasetSpecFa: 'تولید صحنه‌های پیکسلی قطعی ۲۵۶×۱۶۰ (به‌همراه تصویر PNG و مختصات دقیق) و پشتیبانی از ورود مجموعه‌داده‌های تصویری واقعی.',
        groundTruthEn: 'Scene graph & relational tuple derived directly from rendered pixel coordinates.',
        groundTruthFa: 'گراف صحنه و رابطه فضایی استخراج‌شده از مختصات دقیق تصویر.',
        trainTestProtocolEn: 'Diagnostic synthetic pixel split or user-imported real image split; never substitutes decorative 3D geometry for real visual benchmarks.',
        trainTestProtocolFa: 'تقسیم تشخیصی فریم‌های پیکسلی یا مجموعه‌داده واقعی واردشده؛ هندسه‌های سه‌بعدی تزئینی هرگز جایگزین آزمون بینایی نیستند.',
        difficultyLevels: ['Level 2: Two-Object Binding', 'Level 3: Spatial Relation Frame', 'Level 4: Multi-Object Clutter'],
        evaluationMetrics: ['Binding Accuracy', 'Relation Accuracy', 'Cross-Combination Accuracy'],
        knownLimitationsEn: 'Built-in raster frames are clean 2D diagnostic stimuli; real-world occlusion, lighting, and texture require importing external real visual datasets.',
        knownLimitationsFa: 'تصاویر تولیدشده داخلی محرک‌های تشخیصی دوبعدی تمیز هستند؛ نورپردازی و انسداد واقعی نیازمند ورود داده‌های تصویری واقعی است.',
        defaultConfig: { size: 48, maxDepth: 4, seed: 5053, strategy: 'composition', scenario: 'novel_combination' },
    },
    {
        id: 'benchmark_e_symbolic',
        code: 'Benchmark E',
        titleEn: 'Symbolic Composition',
        titleFa: 'ترکیب نمادین (Symbolic Composition)',
        taskDefinitionEn: 'Evaluate systematic composition of logical operators (AND, OR, NOT, IMPLIES, XOR), contexts, and nested symbolic predicates.',
        taskDefinitionFa: 'ارزیابی ترکیب نظام‌مند عملگرهای منطقی، زمینه‌ها و گزاره‌های نمادین تودرتو.',
        datasetSpecEn: 'Parenthesized symbolic AST expressions up to depth 6 with canonical normal form ground truth.',
        datasetSpecFa: 'عبارت‌های درخت نحو انتزاعی نمادین تا عمق ۶ با شکل نرمال کانونیک.',
        groundTruthEn: 'Canonical symbolic AST evaluation / normalized expression string.',
        groundTruthFa: 'ارزیابی کانونیک درخت نحو نمادین.',
        trainTestProtocolEn: 'Structural split holding out operator-depth combinations not seen during training.',
        trainTestProtocolFa: 'تقسیم ساختاری با نگه‌داشتن ترکیب‌های عملگر و عمق دیده‌نشده در آزمون.',
        difficultyLevels: ['Level 3: Unary/Binary Op', 'Level 4: Nested Operator', 'Level 6: Deep Symbolic Tree'],
        evaluationMetrics: ['Exact AST Match', 'Logical Error Rate', 'Structural Error Rate'],
        knownLimitationsEn: 'Symbolic purity abstracts away tokenization ambiguities present in subword LLMs.',
        knownLimitationsFa: 'خلوص نمادین ابهام‌های توکن‌سازی مدل‌های زبانی را انتزاع می‌کند.',
        defaultConfig: { size: 80, maxDepth: 6, seed: 6064, strategy: 'structural', scenario: 'novel_structure' },
    },
    {
        id: 'benchmark_f_multistep',
        code: 'Benchmark F',
        titleEn: 'Multi-Step Composition',
        titleFa: 'ترکیب چندمرحله‌ای (Multi-Step Composition)',
        taskDefinitionEn: 'Evaluate sequential state transformations and conditional execution chains where step k depends on step k-1.',
        taskDefinitionFa: 'ارزیابی تبدیل‌های متوالی حالت و زنجیره‌های شرطی که در آن‌ها گام k به گام k-1 وابسته است.',
        datasetSpecEn: 'Sequential and conditional compositions spanning 2–4 chained operations.',
        datasetSpecFa: 'ترکیب‌های متوالی و شرطی شامل ۲ تا ۴ عملیات زنجیره‌ای.',
        groundTruthEn: 'Ordered multi-step trace STEP1:...>STEP2:... preserving dependency order.',
        groundTruthFa: 'ردپای مرتب‌شده چندگامی با حفظ ترتیب وابستگی‌ها.',
        trainTestProtocolEn: 'Length & step-order generalization split (shorter sequences in train, longer/conditional in test).',
        trainTestProtocolFa: 'تقسیم تعمیم طول و ترتیب (زنجیره‌های کوتاه‌تر در آموزش، طولانی‌تر و شرطی در آزمون).',
        difficultyLevels: ['Level 3: 2-Step Sequence', 'Level 4: Conditional Branch', 'Level 6: Chained Dependency'],
        evaluationMetrics: ['Sequence Exact Match', 'Step Ordering Accuracy', 'Local vs Global Error'],
        knownLimitationsEn: 'Measures exact trace match; partial step credit requires custom step-level parsers.',
        knownLimitationsFa: 'تطابق کامل ردپا را می‌سنجد؛ نمره‌دهی جزئی نیازمند تجزیه‌گر گام‌به‌گام است.',
        defaultConfig: { size: 80, maxDepth: 6, seed: 7075, strategy: 'structural', scenario: 'novel_structure' },
    },
    {
        id: 'benchmark_g_complexity',
        code: 'Benchmark G',
        titleEn: 'Generalization Under Complexity',
        titleFa: 'تعمیم تحت پیچیدگی (Generalization Under Complexity)',
        taskDefinitionEn: 'Measure accuracy degradation curves as structural depth scales monotonically from Level 1 (Atomic) to Level 6 (Multi-Step Relational).',
        taskDefinitionFa: 'اندازه‌گیری منحنی افت دقت هم‌زمان با افزایش یکنواخت عمق ساختاری از سطح ۱ تا سطح ۶.',
        datasetSpecEn: 'Stratified dataset balanced equally across Levels 1–6.',
        datasetSpecFa: 'مجموعه‌داده طبقه‌بندی‌شده و متوازن در تمام سطوح ۱ تا ۶.',
        groundTruthEn: 'Canonical semantic representation stratified by AST depth 1..6.',
        groundTruthFa: 'بازنمایی معنایی کانونیک به تفکیک عمق درخت ۱ تا ۶.',
        trainTestProtocolEn: 'Structural depth split: Levels 1–3 in train, Levels 4–6 in test (true structural extrapolation).',
        trainTestProtocolFa: 'تقسیم عمق ساختاری: سطوح ۱ تا ۳ در آموزش و سطوح ۴ تا ۶ در آزمون (برون‌یابی ساختاری واقعی).',
        difficultyLevels: ['Level 1–2', 'Level 3–4', 'Level 5–6'],
        evaluationMetrics: ['Complexity-Adjusted Accuracy', 'Accuracy vs Depth Slope', 'Local/Global Ratio'],
        knownLimitationsEn: 'Conflates length generalization with hierarchical recursion unless analyzed per AST operator.',
        knownLimitationsFa: 'در صورت تحلیل‌نشدن بر اساس عملگرها، تعمیم طول با بازگشت سلسله‌مراتبی هم‌پوشانی دارد.',
        defaultConfig: { size: 96, maxDepth: 6, seed: 8086, strategy: 'structural', scenario: 'novel_structure' },
    },
];
const VISUAL_COLORS = [
    { name: 'Red', hex: '#e05a6d' },
    { name: 'Blue', hex: '#4ea8de' },
    { name: 'Amber', hex: '#e9c46a' },
    { name: 'Chrome', hex: '#cdebff' },
];
const VISUAL_SHAPES = [
    { name: 'Sphere', shape: 'circle' },
    { name: 'Cube', shape: 'square' },
    { name: 'Prism', shape: 'triangle' },
    { name: 'Node', shape: 'hexagon' },
];
function renderVisualStimulusDataUrl(items, width = 256, height = 160) {
    if (typeof document === 'undefined')
        return undefined;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx)
        return undefined;
    ctx.fillStyle = '#04070b';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = 'rgba(143,216,255,0.12)';
    ctx.lineWidth = 1;
    for (let gx = 32; gx < width; gx += 32) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, height);
        ctx.stroke();
    }
    for (let gy = 32; gy < height; gy += 32) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(width, gy);
        ctx.stroke();
    }
    for (const item of items) {
        ctx.fillStyle = item.color;
        ctx.strokeStyle = '#e4f4ff';
        ctx.lineWidth = 1.5;
        const r = item.size / 2;
        ctx.beginPath();
        if (item.shape === 'circle') {
            ctx.arc(item.x, item.y, r, 0, Math.PI * 2);
        }
        else if (item.shape === 'square') {
            ctx.rect(item.x - r, item.y - r, item.size, item.size);
        }
        else if (item.shape === 'triangle') {
            ctx.moveTo(item.x, item.y - r);
            ctx.lineTo(item.x + r, item.y + r);
            ctx.lineTo(item.x - r, item.y + r);
            ctx.closePath();
        }
        else {
            for (let k = 0; k < 6; k++) {
                const ang = (Math.PI / 3) * k;
                const px = item.x + r * Math.cos(ang);
                const py = item.y + r * Math.sin(ang);
                if (k === 0)
                    ctx.moveTo(px, py);
                else
                    ctx.lineTo(px, py);
            }
            ctx.closePath();
        }
        ctx.fill();
        ctx.stroke();
    }
    return canvas.toDataURL('image/png');
}
function generateLinguisticSamples(count, seed) {
    const rng = new SeededRNG(seed);
    const colors = ['red', 'blue', 'amber', 'chrome', 'obsidian'];
    const objs = ['cube', 'sphere', 'prism', 'vessel'];
    const rels = ['above', 'below', 'near', 'inside'];
    const acts = ['Move', 'Align', 'Inspect', 'Rotate'];
    const samples = [];
    const seen = new Set();
    let idx = 0;
    while (samples.length < count && idx < count * 10) {
        idx++;
        const c1 = rng.pick(colors);
        let c2 = rng.pick(colors);
        if (c2 === c1)
            c2 = colors[(colors.indexOf(c1) + 1) % colors.length];
        const o1 = rng.pick(objs);
        let o2 = rng.pick(objs);
        if (o2 === o1)
            o2 = objs[(objs.indexOf(o1) + 1) % objs.length];
        const rel = rng.pick(rels);
        const act = rng.pick(acts);
        const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
        const s = buildManualComposition({
            type: idx % 3 === 0 ? 'conditional' : 'object_relation',
            attribute1: cap(c1),
            attribute2: cap(c2),
            object1: cap(o1),
            object2: cap(o2),
            action: act,
            relation: rel,
            condition: 'IF_VALID',
            depth: idx % 3 === 0 ? 4 : 3,
            seed,
        });
        s.expression =
            idx % 3 === 0
                ? `If valid, ${act.toLowerCase()} the ${c1} ${o1} ${rel} the ${c2} ${o2}.`
                : `${act} the ${c1} ${o1} ${rel} the ${c2} ${o2}.`;
        s.benchmarkId = 'benchmark_c_linguistic';
        s.id = `ling_${String(samples.length + 1).padStart(4, '0')}_${s.canonicalHash}`;
        if (!seen.has(s.canonicalHash)) {
            seen.add(s.canonicalHash);
            samples.push(s);
        }
    }
    return samples;
}
function generateVisualSamples(count, seed) {
    const rng = new SeededRNG(seed);
    const samples = [];
    for (let i = 0; i < count; i++) {
        const c1 = rng.pick(VISUAL_COLORS);
        const c2 = VISUAL_COLORS[(VISUAL_COLORS.indexOf(c1) + 1 + (i % 3)) % VISUAL_COLORS.length];
        const sh1 = rng.pick(VISUAL_SHAPES);
        const sh2 = VISUAL_SHAPES[(VISUAL_SHAPES.indexOf(sh1) + 1 + (i % 3)) % VISUAL_SHAPES.length];
        const above = i % 2 === 0;
        const item1 = {
            shape: sh1.shape,
            color: c1.hex,
            colorName: c1.name,
            objectName: sh1.name,
            x: 78 + rng.int(-16, 16),
            y: above ? 48 : 112,
            size: 36,
        };
        const item2 = {
            shape: sh2.shape,
            color: c2.hex,
            colorName: c2.name,
            objectName: sh2.name,
            x: 178 + rng.int(-16, 16),
            y: above ? 112 : 48,
            size: 36,
        };
        const rel = above ? 'above' : 'below';
        const s = buildManualComposition({
            type: 'object_relation',
            attribute1: c1.name,
            attribute2: c2.name,
            object1: sh1.name,
            object2: sh2.name,
            relation: rel,
            depth: 3,
            seed,
        });
        s.benchmarkId = 'benchmark_d_visual';
        s.id = `vis_${String(i + 1).padStart(4, '0')}_${s.canonicalHash}`;
        s.visualSpec = {
            width: 256,
            height: 160,
            items: [item1, item2],
            relationText: `${c1.name} ${sh1.name} ${rel} ${c2.name} ${sh2.name}`,
            dataUrl: renderVisualStimulusDataUrl([item1, item2]),
        };
        samples.push(s);
    }
    return samples;
}
export async function buildBenchmarkDataset(params) {
    const spec = BENCHMARK_SPECS.find((b) => b.id === params.benchmarkId) ?? BENCHMARK_SPECS[0];
    const size = params.size ?? spec.defaultConfig.size;
    const seed = params.seed ?? spec.defaultConfig.seed;
    const strategy = params.strategy ?? spec.defaultConfig.strategy;
    const scenario = params.scenario ?? spec.defaultConfig.scenario;
    let samples = [];
    if (params.benchmarkId === 'benchmark_b_relational') {
        const relSuite = generateRelationalSuite({
            seed,
            count: size,
            includeReversals: true,
            includeMultiHop: true,
        });
        samples = [...relSuite.train, ...relSuite.test];
    }
    else if (params.benchmarkId === 'benchmark_c_linguistic') {
        samples = generateLinguisticSamples(size, seed);
    }
    else if (params.benchmarkId === 'benchmark_d_visual') {
        samples = generateVisualSamples(size, seed);
    }
    else if (params.benchmarkId === 'benchmark_e_symbolic') {
        samples = generateCompositions({
            seed,
            count: size,
            types: ['nested', 'conditional', 'hierarchical'],
            minDepth: 3,
            maxDepth: 6,
            benchmarkId: params.benchmarkId,
        }).samples;
    }
    else if (params.benchmarkId === 'benchmark_f_multistep') {
        samples = generateCompositions({
            seed,
            count: size,
            types: ['sequential', 'conditional', 'multi_relational'],
            minDepth: 3,
            maxDepth: 6,
            benchmarkId: params.benchmarkId,
        }).samples;
    }
    else if (params.benchmarkId === 'benchmark_g_complexity') {
        const perLevel = Math.max(4, Math.floor(size / 6));
        const typesByDepth = [
            [1, 'simple'],
            [2, 'multi_attribute'],
            [3, 'object_relation'],
            [4, 'nested'],
            [5, 'hierarchical'],
            [6, 'multi_relational'],
        ];
        for (const [d, t] of typesByDepth) {
            const part = generateCompositions({
                seed: seed + d * 17,
                count: perLevel,
                types: [t],
                minDepth: d,
                maxDepth: d,
                benchmarkId: params.benchmarkId,
            }).samples;
            samples.push(...part);
        }
    }
    else {
        samples = generateCompositions({
            seed,
            count: size,
            types: ['simple', 'multi_attribute', 'object_relation'],
            minDepth: 1,
            maxDepth: 3,
            benchmarkId: params.benchmarkId,
        }).samples;
    }
    const split = await buildControlledSplit({
        name: `${spec.code}: ${spec.titleEn}`,
        samples,
        strategy,
        scenario,
        seed,
        isDemo: params.isDemo,
    });
    // Recompute deterministic dataset hash
    split.datasetHash = await sha256Hex({
        benchmarkId: params.benchmarkId,
        seed,
        strategy,
        trainIds: split.train.map((s) => s.canonicalHash),
        testIds: split.test.map((s) => s.canonicalHash),
    });
    return split;
}
