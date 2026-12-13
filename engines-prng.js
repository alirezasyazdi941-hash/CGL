/**
 * Deterministic PRNG (Mulberry32 + FNV-1a seed mixing) & SHA-256 Fingerprinting
 * Guarantees reproducible sample generation, bootstrap resampling, and data integrity.
 */
export class SeededRNG {
    constructor(seed) {
        this.state = typeof seed === 'number' ? seed >>> 0 : fnv1a32(seed);
        if (this.state === 0)
            this.state = 0x9e3779b9;
    }
    /** Returns deterministic float in [0, 1) */
    next() {
        let t = (this.state += 0x6d2b79f5);
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    /** Returns deterministic integer in [min, max] inclusive */
    int(min, max) {
        if (max <= min)
            return min;
        return min + Math.floor(this.next() * (max - min + 1));
    }
    /** Picks one element deterministically from a non-empty array */
    pick(items) {
        if (items.length === 0) {
            throw new Error('SeededRNG.pick called with empty array');
        }
        return items[Math.floor(this.next() * items.length)];
    }
    /** Returns a deterministically shuffled copy (Fisher-Yates) */
    shuffle(items) {
        const arr = [...items];
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(this.next() * (i + 1));
            const tmp = arr[i];
            arr[i] = arr[j];
            arr[j] = tmp;
        }
        return arr;
    }
}
export function fnv1a32(str) {
    let hash = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
        hash ^= str.charCodeAt(i);
        hash = Math.imul(hash, 0x01000193);
    }
    return hash >>> 0;
}
export function fnv1aHex(str) {
    return fnv1a32(str).toString(16).padStart(8, '0');
}
/** Canonical deterministic JSON serialization with sorted keys */
export function canonicalJson(value) {
    if (value === null || typeof value !== 'object') {
        return JSON.stringify(value);
    }
    if (Array.isArray(value)) {
        return '[' + value.map((item) => canonicalJson(item)).join(',') + ']';
    }
    const obj = value;
    const keys = Object.keys(obj).sort();
    return ('{' +
        keys
            .filter((k) => obj[k] !== undefined)
            .map((k) => JSON.stringify(k) + ':' + canonicalJson(obj[k]))
            .join(',') +
        '}');
}
/** Computes real SHA-256 hex digest using WebCrypto SubtleCrypto */
export async function sha256Hex(input) {
    const str = typeof input === 'string' ? input : canonicalJson(input);
    const bytes = new TextEncoder().encode(str);
    if (typeof crypto !== 'undefined' && crypto.subtle) {
        const digest = await crypto.subtle.digest('SHA-256', bytes);
        const arr = Array.from(new Uint8Array(digest));
        return arr.map((b) => b.toString(16).padStart(2, '0')).join('');
    }
    // Fallback deterministic 64-hex cascade only if SubtleCrypto is unavailable in non-secure context
    let h1 = fnv1a32(str);
    let h2 = fnv1a32(str + '|s2');
    let h3 = fnv1a32(str + '|s3');
    let h4 = fnv1a32(str + '|s4');
    let h5 = fnv1a32(str + '|s5');
    let h6 = fnv1a32(str + '|s6');
    let h7 = fnv1a32(str + '|s7');
    let h8 = fnv1a32(str + '|s8');
    return [h1, h2, h3, h4, h5, h6, h7, h8]
        .map((n) => (n >>> 0).toString(16).padStart(8, '0'))
        .join('');
}
