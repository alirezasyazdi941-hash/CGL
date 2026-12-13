export const NAV_SECTIONS = [
    { id: 'overview', num: '01', groupEn: 'Foundations', groupFa: 'مبانی', labelEn: 'Scientific Overview', labelFa: 'نمای علمی آزمایشگاه' },
    { id: 'foundations', num: '02', groupEn: 'Foundations', groupFa: 'مبانی', labelEn: 'Research Foundations', labelFa: 'مبانی نظری پژوهش' },
    { id: 'generator', num: '03', groupEn: 'Composition & Diagnosis', groupFa: 'ترکیب و تشخیص', labelEn: 'Composition Generator', labelFa: 'موتور تولید ترکیب' },
    { id: 'systematicity', num: '04', groupEn: 'Composition & Diagnosis', groupFa: 'ترکیب و تشخیص', labelEn: 'Systematicity Laboratory', labelFa: 'تعمیم نظام‌مند' },
    { id: 'attribute_binding', num: '05', groupEn: 'Composition & Diagnosis', groupFa: 'ترکیب و تشخیص', labelEn: 'Attribute Binding Lab', labelFa: 'آزمایشگاه اتصال ویژگی' },
    { id: 'relations', num: '06', groupEn: 'Composition & Diagnosis', groupFa: 'ترکیب و تشخیص', labelEn: 'Relational Reasoning Lab', labelFa: 'آزمایشگاه استدلال رابطه‌ای' },
    { id: 'structure', num: '07', groupEn: 'Composition & Diagnosis', groupFa: 'ترکیب و تشخیص', labelEn: 'Structural Generalization', labelFa: 'تعمیم ساختاری' },
    { id: 'benchmarks', num: '08', groupEn: 'Benchmarks & Data', groupFa: 'بنچمارک و داده', labelEn: 'Benchmark Explorer', labelFa: 'کاوشگر بنچمارک‌ها' },
    { id: 'split_integrity', num: '09', groupEn: 'Benchmarks & Data', groupFa: 'بنچمارک و داده', labelEn: 'Dataset & Split Integrity', labelFa: 'یکپارچگی تقسیم و نشت' },
    { id: 'model_evaluation', num: '10', groupEn: 'Evaluation & Inference', groupFa: 'ارزیابی و استنباط', labelEn: 'Model Evaluation', labelFa: 'ارزیابی مدل‌ها' },
    { id: 'statistics', num: '11', groupEn: 'Evaluation & Inference', groupFa: 'ارزیابی و استنباط', labelEn: 'Statistical Analysis', labelFa: 'تحلیل آماری' },
    { id: 'errors', num: '12', groupEn: 'Evaluation & Inference', groupFa: 'ارزیابی و استنباط', labelEn: 'Error Investigation', labelFa: 'بررسی خطاها' },
    { id: 'comparison', num: '13', groupEn: 'Evaluation & Inference', groupFa: 'ارزیابی و استنباط', labelEn: 'Model Comparison', labelFa: 'مقایسه مدل‌ها' },
    { id: 'visualization', num: '14', groupEn: 'Evaluation & Inference', groupFa: 'ارزیابی و استنباط', labelEn: 'Visualization Studio', labelFa: 'استودیوی تجسم علمی' },
    { id: 'experiments', num: '15', groupEn: 'Workflow & Reproducibility', groupFa: 'چرخه و بازتولید', labelEn: 'Experiment Manager', labelFa: 'مدیریت آزمایش‌ها' },
    { id: 'reproducibility', num: '16', groupEn: 'Workflow & Reproducibility', groupFa: 'چرخه و بازتولید', labelEn: 'Reproducibility Center', labelFa: 'مرکز بازتولیدپذیری' },
    { id: 'reports', num: '17', groupEn: 'Workflow & Reproducibility', groupFa: 'چرخه و بازتولید', labelEn: 'Scientific Reports', labelFa: 'گزارش‌های علمی' },
    { id: 'documentation', num: '18', groupEn: 'Instrument & QA', groupFa: 'ابزار و آزمون کیفیت', labelEn: 'Documentation & QA', labelFa: 'مستندات و آزمون کیفیت' },
    { id: 'references', num: '19', groupEn: 'Instrument & QA', groupFa: 'ابزار و آزمون کیفیت', labelEn: 'References', labelFa: 'منابع علمی' },
    { id: 'about', num: '20', groupEn: 'Instrument & QA', groupFa: 'ابزار و آزمون کیفیت', labelEn: 'About CGL', labelFa: 'درباره CGL' },
];
const TEXTS = {
    brandSub: {
        en: 'Institutional AI Tools Initiative · Research Instrument No. 02',
        fa: 'ابتکار ابزارهای پژوهشی هوش مصنوعی · ابزار پژوهشی شماره ۰۲',
    },
    heroTitle: {
        en: 'Compositional Generalization Laboratory',
        fa: 'آزمایشگاه علمی ارزیابی تعمیم ترکیبی در هوش مصنوعی',
    },
    heroQuestion: {
        en: 'Can an artificial intelligence system systematically recombine previously learned primitives, concepts, attributes, and relations to solve genuinely novel compositional tasks?',
        fa: 'آیا یک مدل هوش مصنوعی قادر است اجزای آموخته‌شده را به‌صورت نظام‌مند ترکیب کند و در مواجهه با ساختارها و ترکیب‌های جدید، عملکرد قابل اتکایی ارائه دهد؟',
    },
    quickExperiment: {
        en: 'Run Quick Experiment',
        fa: 'اجرای آزمایش سریع (۱۰۰ نمونه)',
    },
    spatialMode: {
        en: 'Spatial 3D View',
        fa: 'نمای فضایی سه‌بعدی',
    },
    returnLab: {
        en: 'Return to Laboratory',
        fa: 'بازگشت به محیط پژوهش',
    },
    enterXr: {
        en: 'Enter XR',
        fa: 'ورود به واقعیت گسترده (XR)',
    },
    demoBanner: {
        en: 'DEMONSTRATION DATA — Simulated prediction profile active for pipeline walkthrough; not a real external model evaluation.',
        fa: 'داده‌های نمایشی (DEMONSTRATION) — پروفایل پیش‌بینی نمونه برای نمایش مسیر پژوهش فعال است و ارزیابی مدل واقعی بیرونی نیست.',
    },
    noEvalBanner: {
        en: 'No model predictions have been recorded for the active dataset yet. Import real CSV/JSON/JSONL predictions or run a local JS adapter in Model Evaluation.',
        fa: 'هنوز پیش‌بینی واقعی برای مجموعه‌داده فعال ثبت نشده است. در بخش ارزیابی مدل، خروجی CSV/JSON/JSONL وارد کنید یا آداپتر جاوااسکریپت را اجرا کنید.',
    },
    activeExperiment: {
        en: 'Active Experiment',
        fa: 'آزمایش فعال',
    },
    datasetHash: {
        en: 'Dataset Hash',
        fa: 'هش مجموعه‌داده',
    },
    leakageStatus: {
        en: 'Leakage Risk',
        fa: 'خطر نشت',
    },
    seedLabel: {
        en: 'Seed',
        fa: 'بذر تصادفی',
    },
    generate: {
        en: 'Generate',
        fa: 'تولید',
    },
    evaluate: {
        en: 'Evaluate',
        fa: 'ارزیابی',
    },
    exportSvg: {
        en: 'Export SVG',
        fa: 'خروجی SVG',
    },
    exportPng: {
        en: 'Export PNG',
        fa: 'خروجی PNG',
    },
    exportCsv: {
        en: 'Export CSV',
        fa: 'خروجی CSV',
    },
    runTests: {
        en: 'Run Verification Suite',
        fa: 'اجرای کامل آزمون‌های اعتبارسنجی',
    },
    menu: {
        en: 'Modules',
        fa: 'فهرست بخش‌ها',
    },
};
export function tr(lang, key) {
    return TEXTS[key]?.[lang] ?? key;
}
