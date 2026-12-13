import { fnv1aHex, SeededRNG } from './engines-prng.js';
export const GENERATOR_VERSION = 'cgl-comp-1.0.0';
export const DEFAULT_PRIMITIVE_LEXICON = {
    objects: ['Car', 'Bicycle', 'Cube', 'Sphere', 'Prism', 'Drone', 'Vessel', 'Node'],
    attributes: ['Red', 'Blue', 'Amber', 'Obsidian', 'Chrome', 'Large', 'Small', 'Metallic'],
    actions: ['Move', 'Rotate', 'Align', 'Invert', 'Connect', 'Bind', 'Inspect', 'Transfer'],
    entities: ['Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta'],
    relations: ['above', 'below', 'before', 'after', 'inside', 'outside', 'near', 'far', 'parent_of', 'causes'],
    operators: ['AND', 'OR', 'NOT', 'IMPLIES', 'XOR', 'COMPOSE'],
    conditions: ['IF_VALID', 'UNLESS_LOCKED', 'WHEN_ACTIVE', 'WHILE_ALIGNED'],
    contexts: ['StaticFrame', 'RotatedFrame', 'ScaledFrame', 'NoisyContext'],
    logicalExpressions: ['P(x)', 'Q(x,y)', '∀x:R(x)', '∃y:B(y)'],
    nestedStructures: ['Tree(2)', 'Tree(3)', 'Chain(3)', 'Cycle(4)'],
};
export function validateCompositionSample(sample) {
    const notes = [];
    if (!sample.expression || sample.expression.trim().length === 0) {
        notes.push('Empty expression');
    }
    if (!sample.groundTruth || sample.groundTruth.trim().length === 0) {
        notes.push('Missing ground truth');
    }
    if (sample.depth < 1 || sample.depth > 6) {
        notes.push(`Depth ${sample.depth} out of valid range [1, 6]`);
    }
    if (sample.primitives.length === 0) {
        notes.push('No primitives recorded');
    }
    const astCheck = verifyAstIntegrity(sample.ast, new Set());
    if (!astCheck.ok) {
        notes.push(astCheck.reason ?? 'Invalid AST structure');
    }
    return { isValid: notes.length === 0, notes };
}
function verifyAstIntegrity(node, visited) {
    if (!node.id || !node.label) {
        return { ok: false, reason: 'AST node missing id or label' };
    }
    if (visited.has(node.id)) {
        return { ok: false, reason: `Cycle detected at node ${node.id}` };
    }
    visited.add(node.id);
    if (node.children) {
        for (const child of node.children) {
            const res = verifyAstIntegrity(child, visited);
            if (!res.ok)
                return res;
        }
    }
    return { ok: true };
}
export function computeAstDepth(node) {
    if (!node.children || node.children.length === 0)
        return 1;
    let maxChild = 0;
    for (const child of node.children) {
        const d = computeAstDepth(child);
        if (d > maxChild)
            maxChild = d;
    }
    return 1 + maxChild;
}
export function buildManualComposition(input) {
    const seed = input.seed ?? 42;
    const attr1 = (input.attribute1 ?? 'Red').trim();
    const attr2 = (input.attribute2 ?? 'Blue').trim();
    const obj1 = input.object1.trim() || 'Car';
    const obj2 = (input.object2 ?? 'Bicycle').trim();
    const action = (input.action ?? 'Move').trim();
    const rel = (input.relation ?? 'above').trim();
    const op = (input.operator ?? 'AND').trim();
    const cond = (input.condition ?? 'IF_VALID').trim();
    const ctx = (input.context ?? 'StaticFrame').trim();
    let expression = '';
    let groundTruth = '';
    let canonicalForm = '';
    let ast;
    let primitives = [];
    let relationsUsed = [];
    switch (input.type) {
        case 'simple': {
            expression = `${attr1} ${obj1}`;
            canonicalForm = `BIND(${attr1},${obj1})`;
            groundTruth = `ENTITY:${obj1}|ATTR:${attr1}`;
            primitives = [attr1, obj1];
            ast = {
                id: 'n0',
                kind: 'attribute_pair',
                label: expression,
                children: [
                    { id: 'n1', kind: 'atom', label: attr1, category: 'attributes' },
                    { id: 'n2', kind: 'atom', label: obj1, category: 'objects' },
                ],
            };
            break;
        }
        case 'multi_attribute': {
            expression = `${attr1} ${attr2} ${obj1}`;
            canonicalForm = `BIND_MULTI(${attr1},${attr2},${obj1})`;
            groundTruth = `ENTITY:${obj1}|ATTRS:${attr1}+${attr2}`;
            primitives = [attr1, attr2, obj1];
            ast = {
                id: 'n0',
                kind: 'attribute_pair',
                label: expression,
                children: [
                    { id: 'n1', kind: 'atom', label: attr1, category: 'attributes' },
                    { id: 'n2', kind: 'atom', label: attr2, category: 'attributes' },
                    { id: 'n3', kind: 'atom', label: obj1, category: 'objects' },
                ],
            };
            break;
        }
        case 'object_relation': {
            expression = `${attr1} ${obj1} ${rel} ${attr2} ${obj2}`;
            canonicalForm = `REL(${rel},BIND(${attr1},${obj1}),BIND(${attr2},${obj2}))`;
            groundTruth = `REL:${rel}(${attr1}:${obj1},${attr2}:${obj2})`;
            primitives = [attr1, obj1, attr2, obj2];
            relationsUsed = [rel];
            ast = {
                id: 'n0',
                kind: 'relation',
                label: rel,
                category: 'relations',
                children: [
                    {
                        id: 'n1',
                        kind: 'attribute_pair',
                        label: `${attr1} ${obj1}`,
                        children: [
                            { id: 'n1a', kind: 'atom', label: attr1, category: 'attributes' },
                            { id: 'n1b', kind: 'atom', label: obj1, category: 'objects' },
                        ],
                    },
                    {
                        id: 'n2',
                        kind: 'attribute_pair',
                        label: `${attr2} ${obj2}`,
                        children: [
                            { id: 'n2a', kind: 'atom', label: attr2, category: 'attributes' },
                            { id: 'n2b', kind: 'atom', label: obj2, category: 'objects' },
                        ],
                    },
                ],
            };
            break;
        }
        case 'nested': {
            expression = `${op}(${attr1} ${obj1} ${rel} ${attr2} ${obj2}, ${ctx})`;
            canonicalForm = `OP(${op},REL(${rel},BIND(${attr1},${obj1}),BIND(${attr2},${obj2})),CTX(${ctx}))`;
            groundTruth = `${op}[REL:${rel}(${attr1}:${obj1},${attr2}:${obj2})|CTX:${ctx}]`;
            primitives = [op, attr1, obj1, attr2, obj2, ctx];
            relationsUsed = [rel];
            ast = {
                id: 'n0',
                kind: 'operator',
                label: op,
                category: 'operators',
                children: [
                    {
                        id: 'n1',
                        kind: 'relation',
                        label: rel,
                        category: 'relations',
                        children: [
                            {
                                id: 'n1a',
                                kind: 'attribute_pair',
                                label: `${attr1} ${obj1}`,
                                children: [
                                    { id: 'n1a1', kind: 'atom', label: attr1, category: 'attributes' },
                                    { id: 'n1a2', kind: 'atom', label: obj1, category: 'objects' },
                                ],
                            },
                            {
                                id: 'n1b',
                                kind: 'attribute_pair',
                                label: `${attr2} ${obj2}`,
                                children: [
                                    { id: 'n1b1', kind: 'atom', label: attr2, category: 'attributes' },
                                    { id: 'n1b2', kind: 'atom', label: obj2, category: 'objects' },
                                ],
                            },
                        ],
                    },
                    { id: 'n2', kind: 'atom', label: ctx, category: 'contexts' },
                ],
            };
            break;
        }
        case 'sequential': {
            expression = `${action} ${attr1} ${obj1} THEN ${action} ${attr2} ${obj2}`;
            canonicalForm = `SEQ(ACT(${action},BIND(${attr1},${obj1})),ACT(${action},BIND(${attr2},${obj2})))`;
            groundTruth = `STEP1:${action}(${attr1}:${obj1})>STEP2:${action}(${attr2}:${obj2})`;
            primitives = [action, attr1, obj1, attr2, obj2];
            ast = {
                id: 'n0',
                kind: 'sequence',
                label: 'SEQ',
                children: [
                    {
                        id: 'n1',
                        kind: 'operator',
                        label: action,
                        category: 'actions',
                        children: [
                            { id: 'n1a', kind: 'atom', label: attr1, category: 'attributes' },
                            { id: 'n1b', kind: 'atom', label: obj1, category: 'objects' },
                        ],
                    },
                    {
                        id: 'n2',
                        kind: 'operator',
                        label: action,
                        category: 'actions',
                        children: [
                            { id: 'n2a', kind: 'atom', label: attr2, category: 'attributes' },
                            { id: 'n2b', kind: 'atom', label: obj2, category: 'objects' },
                        ],
                    },
                ],
            };
            break;
        }
        case 'conditional': {
            expression = `${cond} -> ${action} ${attr1} ${obj1} ${rel} ${attr2} ${obj2}`;
            canonicalForm = `COND(${cond},ACT(${action},REL(${rel},BIND(${attr1},${obj1}),BIND(${attr2},${obj2}))))`;
            groundTruth = `WHEN(${cond})=>${action}[REL:${rel}(${attr1}:${obj1},${attr2}:${obj2})]`;
            primitives = [cond, action, attr1, obj1, attr2, obj2];
            relationsUsed = [rel];
            ast = {
                id: 'n0',
                kind: 'condition',
                label: cond,
                category: 'conditions',
                children: [
                    {
                        id: 'n1',
                        kind: 'operator',
                        label: action,
                        category: 'actions',
                        children: [
                            {
                                id: 'n1a',
                                kind: 'relation',
                                label: rel,
                                category: 'relations',
                                children: [
                                    { id: 'n1a1', kind: 'atom', label: `${attr1} ${obj1}` },
                                    { id: 'n1a2', kind: 'atom', label: `${attr2} ${obj2}` },
                                ],
                            },
                        ],
                    },
                ],
            };
            break;
        }
        case 'hierarchical': {
            expression = `GROUP(${ctx}) { ${attr1} ${obj1} [${rel}] ${attr2} ${obj2} }`;
            canonicalForm = `HIER(${ctx},REL(${rel},BIND(${attr1},${obj1}),BIND(${attr2},${obj2})))`;
            groundTruth = `HIER:${ctx}[${rel}(${attr1}:${obj1},${attr2}:${obj2})]`;
            primitives = [ctx, attr1, obj1, attr2, obj2];
            relationsUsed = [rel];
            ast = {
                id: 'n0',
                kind: 'hierarchy',
                label: `GROUP(${ctx})`,
                children: [
                    {
                        id: 'n1',
                        kind: 'relation',
                        label: rel,
                        category: 'relations',
                        children: [
                            {
                                id: 'n1a',
                                kind: 'attribute_pair',
                                label: `${attr1} ${obj1}`,
                                children: [
                                    { id: 'n1a1', kind: 'atom', label: attr1, category: 'attributes' },
                                    { id: 'n1a2', kind: 'atom', label: obj1, category: 'objects' },
                                ],
                            },
                            {
                                id: 'n1b',
                                kind: 'attribute_pair',
                                label: `${attr2} ${obj2}`,
                                children: [
                                    { id: 'n1b1', kind: 'atom', label: attr2, category: 'attributes' },
                                    { id: 'n1b2', kind: 'atom', label: obj2, category: 'objects' },
                                ],
                            },
                        ],
                    },
                ],
            };
            break;
        }
        case 'multi_relational': {
            const rel2 = rel === 'above' ? 'near' : 'connected';
            expression = `(${attr1} ${obj1} ${rel} ${attr2} ${obj2}) ${op} (${attr2} ${obj2} ${rel2} ${attr1} ${obj1})`;
            canonicalForm = `MREL(${op},REL(${rel},${attr1}:${obj1},${attr2}:${obj2}),REL(${rel2},${attr2}:${obj2},${attr1}:${obj1}))`;
            groundTruth = `MREL:${op}[${rel}(${attr1}:${obj1},${attr2}:${obj2});${rel2}(${attr2}:${obj2},${attr1}:${obj1})]`;
            primitives = [attr1, obj1, attr2, obj2, op];
            relationsUsed = [rel, rel2];
            ast = {
                id: 'n0',
                kind: 'operator',
                label: op,
                category: 'operators',
                children: [
                    {
                        id: 'n1',
                        kind: 'relation',
                        label: rel,
                        category: 'relations',
                        children: [
                            { id: 'n1a', kind: 'atom', label: `${attr1} ${obj1}` },
                            { id: 'n1b', kind: 'atom', label: `${attr2} ${obj2}` },
                        ],
                    },
                    {
                        id: 'n2',
                        kind: 'relation',
                        label: rel2,
                        category: 'relations',
                        children: [
                            { id: 'n2a', kind: 'atom', label: `${attr2} ${obj2}` },
                            { id: 'n2b', kind: 'atom', label: `${attr1} ${obj1}` },
                        ],
                    },
                ],
            };
            break;
        }
    }
    const computedDepth = Math.min(6, Math.max(1, input.depth ?? computeAstDepth(ast)));
    const canonicalHash = fnv1aHex(canonicalForm);
    const sample = {
        id: `cmp_${canonicalHash}`,
        seed,
        compositionType: input.type,
        benchmarkId: 'custom',
        depth: computedDepth,
        arity: primitives.length,
        primitives: Array.from(new Set(primitives)),
        relationsUsed,
        expression,
        canonicalForm,
        canonicalHash,
        groundTruth,
        ast,
        metadata: {
            createdAt: new Date(1765649707000).toISOString(),
            generatorVersion: GENERATOR_VERSION,
            isValid: true,
        },
    };
    const check = validateCompositionSample(sample);
    sample.metadata.isValid = check.isValid;
    sample.metadata.validationNotes = check.notes;
    return sample;
}
function targetDepthForType(type, minDepth, maxDepth, rng) {
    const naturalRange = {
        simple: [1, 2],
        multi_attribute: [2, 3],
        object_relation: [3, 4],
        nested: [4, 5],
        sequential: [3, 5],
        conditional: [4, 6],
        hierarchical: [5, 6],
        multi_relational: [5, 6],
    };
    const [nMin, nMax] = naturalRange[type];
    const lo = Math.max(minDepth, nMin);
    const hi = Math.min(maxDepth, nMax);
    if (lo > hi)
        return rng.int(minDepth, maxDepth);
    return rng.int(lo, hi);
}
export function generateCompositions(config) {
    const rng = new SeededRNG(config.seed);
    const lexicon = {
        ...DEFAULT_PRIMITIVE_LEXICON,
        ...(config.customPrimitives ?? {}),
    };
    const types = config.types.length > 0 ? config.types : ['simple', 'object_relation', 'nested'];
    const avoidDuplicates = config.avoidDuplicates ?? true;
    const seenHashes = new Set();
    const samples = [];
    let duplicatesSkipped = 0;
    let attempts = 0;
    const maxAttempts = Math.max(config.count * 12, 200);
    while (samples.length < config.count && attempts < maxAttempts) {
        attempts++;
        const type = types[(samples.length + attempts - 1) % types.length];
        const attr1 = rng.pick(lexicon.attributes);
        let attr2 = rng.pick(lexicon.attributes);
        if (lexicon.attributes.length > 1 && attr2 === attr1) {
            attr2 = lexicon.attributes[(lexicon.attributes.indexOf(attr1) + 1) % lexicon.attributes.length];
        }
        const obj1 = rng.pick(lexicon.objects);
        let obj2 = rng.pick(lexicon.objects);
        if (lexicon.objects.length > 1 && obj2 === obj1) {
            obj2 = lexicon.objects[(lexicon.objects.indexOf(obj1) + 1) % lexicon.objects.length];
        }
        const action = rng.pick(lexicon.actions);
        const relation = rng.pick(lexicon.relations);
        const operator = rng.pick(lexicon.operators);
        const condition = rng.pick(lexicon.conditions);
        const context = rng.pick(lexicon.contexts);
        const depth = targetDepthForType(type, config.minDepth, config.maxDepth, rng);
        const sample = buildManualComposition({
            type,
            attribute1: attr1,
            attribute2: attr2,
            object1: obj1,
            object2: obj2,
            action,
            relation,
            operator,
            condition,
            context,
            depth,
            seed: config.seed,
        });
        sample.benchmarkId = config.benchmarkId ?? 'custom';
        sample.id = `cmp_${String(samples.length + 1).padStart(4, '0')}_${sample.canonicalHash}`;
        if (avoidDuplicates && seenHashes.has(sample.canonicalHash)) {
            duplicatesSkipped++;
            continue;
        }
        seenHashes.add(sample.canonicalHash);
        samples.push(sample);
    }
    return { samples, duplicatesSkipped };
}
