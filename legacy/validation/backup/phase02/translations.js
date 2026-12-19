/**
 * Centralized internationalization: one active display language at a time.
 *
 * - String tables per language; a value may be a function for plurals/params.
 * - The selected language persists in localStorage and is restored on load.
 * - Markup binds strings declaratively:
 *     data-i18n="key"        → textContent
 *     data-i18n-title="key"  → title (native tooltip / contextual help)
 *     data-i18n-aria="key"   → aria-label
 * - Technical acronyms (VPN, IDS/IPS, ERP, IP) are kept as-is in both languages.
 */

const arMinutesAgo = (n) => {
  if (n <= 0) return 'الآن';
  if (n === 1) return 'منذ دقيقة';
  if (n === 2) return 'منذ دقيقتين';
  if (n <= 10) return `منذ ${n} دقائق`;
  return `منذ ${n} دقيقة`;
};

const enMinutesAgo = (n) => {
  if (n <= 0) return 'just now';
  if (n === 1) return '1 min ago';
  return `${n} min ago`;
};

export const translations = {
  ar: {
    'app.title': 'مركز مراقبة العمليات',

    'nav.dashboard': 'لوحة التحكم',
    'nav.infrastructure': 'البنية التحتية',
    'nav.cybersecurity': 'الأمن السيبراني',
    'nav.network': 'الشبكة',
    'nav.alerts': 'التنبيهات',
    'nav.reports': 'التقارير',

    'a11y.primaryNav': 'التنقل الرئيسي',
    'a11y.language': 'اللغة',
    'a11y.userProfile': 'الملف الشخصي',
    'a11y.vizMode': 'وضع العرض',
    'a11y.help': 'مساعدة',
    'a11y.attackChart': 'مخطط محاولات الهجوم',

    'health.overall': 'الصحة العامة',
    'health.healthy': 'سليم',
    'health.warning': 'تحذير',
    'health.critical': 'حرج',
    'health.unavailable': 'غير متاح',
    'health.help': 'ملخص الحالة التشغيلية للمؤسسة بناءً على الأنظمة والأجهزة والخدمات المراقبة.',

    'stats.title': 'إحصائيات الأنظمة',
    'stats.total': 'إجمالي الأنظمة',
    'stats.network': 'أجهزة الشبكة',
    'stats.security': 'أجهزة الأمن',
    'stats.help': 'عدد الأصول المسجّلة في طبقة المراقبة المركزية (بيانات محاكاة).',

    'dist.title': 'توزيع الحالة',
    'dist.center': 'سليم',
    'dist.help': 'نسبة الأنظمة في حالة سليمة مقابل التحذير والحرج وغير المتاح.',

    'alerts.title': 'التنبيهات النشطة',
    'alerts.help': 'حوادث وتحذيرات مؤكدة أو مشتبه بها. المنصة للقراءة فقط — استخدم أدوات الإدارة المتخصصة للمعالجة.',
    'alerts.confirmed': 'مؤكد',
    'alerts.suspected': 'مشتبه',

    'category.security': 'أمن',
    'category.network': 'شبكة',
    'category.server': 'خوادم',
    'category.service': 'خدمات',
    'category.application': 'تطبيقات',
    'category.database': 'قواعد بيانات',
    'category.recovery': 'استعادة',

    'time.minutesAgo': arMinutesAgo,

    'actions.title': 'الإجراءات الأخيرة',
    'actions.help': 'سجل إجراءات تشغيلية مسجّلة من أدوات الإدارة المتخصصة (محاكاة).',

    'traffic.title': 'حركة الشبكة',
    'traffic.inbound': 'وارد',
    'traffic.outbound': 'صادر',
    'traffic.help': 'حجم حركة البيانات الواردة والصادرة خلال الفترة الزمنية المعروضة (محاكاة).',

    'attacks.title': 'محاولات الهجوم',
    'attacks.subtitle': 'آخر 24 ساعة',
    'attacks.help': 'عدد محاولات الهجوم المكتشفة خلال 24 ساعة مع اتجاه التغير مقارنة بالفترة السابقة.',

    'availability.title': 'توفر الخدمات الحرجة',
    'availability.help': 'نسبة التوفر للخدمات الحرجة خلال نافذة المراقبة الحالية.',

    'kpi.title': 'مؤشرات الأداء الرئيسية',
    'kpi.availability': 'توفر الأنظمة',
    'kpi.response': 'متوسط الاستجابة',
    'kpi.utilization': 'استخدام الموارد',
    'kpi.help': 'مؤشرات أداء تشغيلية رئيسية مجمّعة من مصادر المراقبة.',
    'unit.ms': 'ms',

    'viz.infra': 'عرض البنية التحتية',
    'viz.topology': 'طوبولوجيا الشبكة الحية',
    'viz.legend.healthy': 'سليم',
    'viz.legend.warning': 'تحذير',
    'viz.legend.critical': 'حرج',
    'viz.legend.unavailable': 'غير متاح',
    'viz.legend.traffic': 'حركة بيانات',
    'viz.help': 'اسحب للتدوير، مرّر للتكبير، انقر لتحديد أصل. التبديل بين الوضعين يحافظ على التحديد والسيناريو.',
    'viz.scenario': 'سيناريو',

    'scenario.normal': 'تشغيل عادي',
    'scenario.dbOutage': 'تعطل قاعدة البيانات',
    'scenario.serverFailure': 'فشل خادم',
    'scenario.networkDisconnect': 'انقطاع شبكة',
    'scenario.appOutage': 'تعطل تطبيق',
    'scenario.cyberThreat': 'تهديد سيبراني مكتشف',
    'scenario.threatBlocked': 'تهديد محظور بالجدار الناري',
    'scenario.recovery': 'استعادة خدمة',

    'alert.blockedAttack': 'هجوم محظور',
    'alert.blockedAttackDesc': 'تم حظر محاولة اقتحام عند الجدار الناري',
    'alert.latencySpike': 'ارتفاع زمن الاستجابة',
    'alert.latencySpikeDesc': 'زيادة ملحوظة في زمن استجابة الشبكة المؤسسية',
    'alert.lowServerPerf': 'أداء خادم منخفض',
    'alert.lowServerPerfDesc': 'استخدام مرتفع لوحدة المعالجة على رف الخوادم 2',
    'alert.tempOutage': 'انقطاع مؤقت',
    'alert.tempOutageDesc': 'انقطاع مؤقت في خدمات المستخدمين',
    'alert.dbDown': 'قاعدة البيانات غير متاحة',
    'alert.dbDownDesc': 'فشل الاتصال بمجموعة قواعد البيانات — تطبيقات معتمدة متأثرة',
    'alert.serverFail': 'فشل خادم',
    'alert.serverFailDesc': 'رف الخوادم 2 خارج الخدمة — إعادة التشغيل مطلوبة عبر أداة الإدارة',
    'alert.netDown': 'انقطاع رابط الشبكة',
    'alert.netDownDesc': 'انقطاع الاتصال بين الشبكة المؤسسية ومركز البيانات',
    'alert.appDown': 'تعطل التطبيق',
    'alert.appDownDesc': 'طبقة التطبيقات غير مستجيبة — خدمات المستخدمين متأثرة',
    'alert.cyberThreat': 'تهديد سيبراني مكتشف',
    'alert.cyberThreatDesc': 'كشف IDS/IPS عن نشاط مشبوه وارد من الإنترنت',
    'alert.threatBlocked': 'تهديد محظور',
    'alert.threatBlockedDesc': 'الجدار الناري حظر التهديد بنجاح — لا تأثير تشغيلي',
    'alert.recovered': 'استعادة الخدمة',
    'alert.recoveredDesc': 'تمت استعادة الخدمة المتأثرة وعادت المؤشرات إلى الطبيعي',

    'action.portBlocked': 'تم حظر المنفذ 12',
    'action.ruleApplied': 'تطبيق قاعدة أمنية جديدة',
    'action.serviceRestored': 'استعادة خدمة المستخدمين',
    'action.dbFailover': 'تفعيل تجاوز فشل قاعدة البيانات',
    'action.serverIsolated': 'عزل رف الخوادم المتأثر',
    'action.linkReroute': 'إعادة توجيه حركة الشبكة',
    'action.appRestart': 'طلب إعادة تشغيل التطبيق (أداة خارجية)',
    'action.idsAlert': 'تسجيل تنبيه IDS/IPS',
    'action.fwBlock': 'قاعدة حظر جديدة على الجدار الناري',
    'action.healthCheck': 'فحص صحة بعد الاستعادة',

    'service.erp': 'نظام ERP',
    'service.docs': 'نظام الوثائق',
    'service.email': 'البريد الإلكتروني',
    'service.portal': 'بوابة الموظفين',

    'asset.datacenter': 'مركز البيانات',
    'asset.rack1': 'رف خوادم 1',
    'asset.rack2': 'رف خوادم 2',
    'asset.rack3': 'رف خوادم 3',
    'asset.internet': 'الإنترنت',
    'asset.firewall': 'الجدار الناري',
    'asset.ids': 'IDS/IPS',
    'asset.vpn': 'VPN',
    'asset.coreSystems': 'الأنظمة الأساسية',
    'asset.databases': 'قواعد البيانات',
    'asset.applications': 'التطبيقات',
    'asset.userServices': 'خدمات المستخدمين',
    'asset.corporateNetwork': 'الشبكة المؤسسية',
    'asset.branches': 'الفروع',

    'details.title': 'تفاصيل الأصل',
    'details.status': 'الحالة',
    'details.type': 'النوع',
    'details.id': 'المعرّف',
    'details.dependents': 'الأصول المعتمدة',
    'details.rootCause': 'سبب محتمل',
    'details.confirmed': 'حادث مؤكد',
    'details.suspected': 'سبب مشتبه',
    'details.adminLink': 'فتح أداة الإدارة ←',
    'details.readonly': 'هذه المنصة للقراءة فقط ولا تنفّذ إجراءات تصحيحية.',
    'details.none': '—',
    'details.incident': 'سياق الحادث',
    'details.close': 'إغلاق',
    'list.separator': '، ',

    'type.datacenter': 'مركز بيانات',
    'type.server': 'خادم',
    'type.cloud': 'سحابة / إنترنت',
    'type.firewall': 'جدار ناري',
    'type.security': 'أمن',
    'type.vpn': 'VPN',
    'type.system': 'نظام',
    'type.database': 'قاعدة بيانات',
    'type.application': 'تطبيق',
    'type.service': 'خدمة',
    'type.network': 'شبكة',
    'type.branch': 'فرع',
    'type.node': 'عقدة شبكة',
  },

  en: {
    'app.title': 'Operations Monitoring Center',

    'nav.dashboard': 'Dashboard',
    'nav.infrastructure': 'Infrastructure',
    'nav.cybersecurity': 'Cybersecurity',
    'nav.network': 'Network',
    'nav.alerts': 'Alerts',
    'nav.reports': 'Reports',

    'a11y.primaryNav': 'Primary navigation',
    'a11y.language': 'Language',
    'a11y.userProfile': 'User profile',
    'a11y.vizMode': 'Visualization mode',
    'a11y.help': 'Help',
    'a11y.attackChart': 'Attack attempts chart',

    'health.overall': 'Overall Health',
    'health.healthy': 'Healthy',
    'health.warning': 'Warning',
    'health.critical': 'Critical',
    'health.unavailable': 'Unavailable',
    'health.help': 'Organizational operational health summary based on monitored systems, devices, and services.',

    'stats.title': 'System Stats',
    'stats.total': 'Total Systems',
    'stats.network': 'Network Devices',
    'stats.security': 'Security Devices',
    'stats.help': 'Count of assets registered in the central monitoring layer (simulated data).',

    'dist.title': 'Health Distribution',
    'dist.center': 'Healthy',
    'dist.help': 'Share of systems that are healthy versus warning, critical, and unavailable.',

    'alerts.title': 'Active Alerts',
    'alerts.help': 'Confirmed or suspected incidents. Read-only platform — use specialized admin tools for remediation.',
    'alerts.confirmed': 'Confirmed',
    'alerts.suspected': 'Suspected',

    'category.security': 'Security',
    'category.network': 'Network',
    'category.server': 'Server',
    'category.service': 'Service',
    'category.application': 'Application',
    'category.database': 'Database',
    'category.recovery': 'Recovery',

    'time.minutesAgo': enMinutesAgo,

    'actions.title': 'Recent Actions',
    'actions.help': 'Operational actions recorded from specialized administration tools (simulated).',

    'traffic.title': 'Network Traffic',
    'traffic.inbound': 'Inbound',
    'traffic.outbound': 'Outbound',
    'traffic.help': 'Inbound and outbound traffic volume over the displayed time window (simulated).',

    'attacks.title': 'Attack Attempts',
    'attacks.subtitle': 'Last 24 hours',
    'attacks.help': 'Detected attack attempts over 24 hours with change versus the prior period.',

    'availability.title': 'Critical Service Availability',
    'availability.help': 'Availability percentage for critical services in the current monitoring window.',

    'kpi.title': 'Key Performance Indicators',
    'kpi.availability': 'System Availability',
    'kpi.response': 'Avg Response Time',
    'kpi.utilization': 'Resource Utilization',
    'kpi.help': 'Key operational KPIs aggregated from monitoring sources.',
    'unit.ms': 'ms',

    'viz.infra': 'Infrastructure View',
    'viz.topology': 'Live Network Topology',
    'viz.legend.healthy': 'Healthy',
    'viz.legend.warning': 'Warning',
    'viz.legend.critical': 'Critical',
    'viz.legend.unavailable': 'Unavailable',
    'viz.legend.traffic': 'Traffic',
    'viz.help': 'Drag to rotate, scroll to zoom, click to select an asset. Mode switch preserves selection and scenario.',
    'viz.scenario': 'Scenario',

    'scenario.normal': 'Normal operations',
    'scenario.dbOutage': 'Database outage',
    'scenario.serverFailure': 'Server failure',
    'scenario.networkDisconnect': 'Network disconnection',
    'scenario.appOutage': 'Application outage',
    'scenario.cyberThreat': 'Cybersecurity threat detected',
    'scenario.threatBlocked': 'Threat blocked by firewall',
    'scenario.recovery': 'Service recovery',

    'alert.blockedAttack': 'Blocked Attack',
    'alert.blockedAttackDesc': 'Intrusion attempt blocked at the firewall',
    'alert.latencySpike': 'Network Latency Spike',
    'alert.latencySpikeDesc': 'Notable increase in corporate network latency',
    'alert.lowServerPerf': 'Low Server Performance',
    'alert.lowServerPerfDesc': 'Elevated CPU on server rack 2',
    'alert.tempOutage': 'Temporary System Outage',
    'alert.tempOutageDesc': 'Temporary disruption in user services',
    'alert.dbDown': 'Database Unavailable',
    'alert.dbDownDesc': 'Database cluster connectivity failure — dependent applications impacted',
    'alert.serverFail': 'Server Failure',
    'alert.serverFailDesc': 'Server rack 2 offline — remediation via admin tool required',
    'alert.netDown': 'Network Link Down',
    'alert.netDownDesc': 'Connectivity loss between corporate network and data center',
    'alert.appDown': 'Application Outage',
    'alert.appDownDesc': 'Application tier unresponsive — user services impacted',
    'alert.cyberThreat': 'Cyber Threat Detected',
    'alert.cyberThreatDesc': 'IDS/IPS detected suspicious inbound activity from the internet',
    'alert.threatBlocked': 'Threat Blocked',
    'alert.threatBlockedDesc': 'Firewall successfully blocked the threat — no operational impact',
    'alert.recovered': 'Service Recovered',
    'alert.recoveredDesc': 'Affected service restored; indicators returned to normal',

    'action.portBlocked': 'Port 12 blocked',
    'action.ruleApplied': 'New security rule applied',
    'action.serviceRestored': 'User service restored',
    'action.dbFailover': 'Database failover activated',
    'action.serverIsolated': 'Affected server rack isolated',
    'action.linkReroute': 'Network traffic rerouted',
    'action.appRestart': 'Application restart requested (external tool)',
    'action.idsAlert': 'IDS/IPS alert logged',
    'action.fwBlock': 'New firewall block rule',
    'action.healthCheck': 'Post-recovery health check',

    'service.erp': 'ERP System',
    'service.docs': 'Document System',
    'service.email': 'Email',
    'service.portal': 'Employee Portal',

    'asset.datacenter': 'Data Center',
    'asset.rack1': 'Server Rack 1',
    'asset.rack2': 'Server Rack 2',
    'asset.rack3': 'Server Rack 3',
    'asset.internet': 'Internet',
    'asset.firewall': 'Firewall',
    'asset.ids': 'IDS/IPS',
    'asset.vpn': 'VPN',
    'asset.coreSystems': 'Core Systems',
    'asset.databases': 'Databases',
    'asset.applications': 'Applications',
    'asset.userServices': 'User Services',
    'asset.corporateNetwork': 'Corporate Network',
    'asset.branches': 'Branches',

    'details.title': 'Asset Details',
    'details.status': 'Status',
    'details.type': 'Type',
    'details.id': 'ID',
    'details.dependents': 'Dependent assets',
    'details.rootCause': 'Potential root cause',
    'details.confirmed': 'Confirmed incident',
    'details.suspected': 'Suspected cause',
    'details.adminLink': 'Open admin tool →',
    'details.readonly': 'This platform is read-only and does not execute remediation.',
    'details.none': '—',
    'details.incident': 'Incident context',
    'details.close': 'Close',
    'list.separator': ', ',

    'type.datacenter': 'Data Center',
    'type.server': 'Server',
    'type.cloud': 'Cloud / Internet',
    'type.firewall': 'Firewall',
    'type.security': 'Security',
    'type.vpn': 'VPN',
    'type.system': 'System',
    'type.database': 'Database',
    'type.application': 'Application',
    'type.service': 'Service',
    'type.network': 'Network',
    'type.branch': 'Branch',
    'type.node': 'Network Node',
  },
};

/** Arabic uses Latin digits to match the dashboard's numeric typography. */
export const LANGUAGES = {
  ar: { dir: 'rtl', locale: 'ar-SA-u-nu-latn' },
  en: { dir: 'ltr', locale: 'en-GB' },
};
const DEFAULT_LANG = 'ar';
const STORAGE_KEY = 'omc.lang';
const listeners = new Set();

function readStoredLang() {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    return v in LANGUAGES ? v : null;
  } catch {
    return null;
  }
}

let currentLang = readStoredLang() || DEFAULT_LANG;

export function getLang() {
  return currentLang;
}

export function getDir() {
  return LANGUAGES[currentLang].dir;
}

export function getLocale() {
  return LANGUAGES[currentLang].locale;
}

export function setLang(lang) {
  const next = lang in LANGUAGES ? lang : DEFAULT_LANG;
  const changed = next !== currentLang;
  currentLang = next;
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    /* storage unavailable (private mode): language still applies for this session */
  }
  if (changed) listeners.forEach((cb) => cb(next));
  return currentLang;
}

export function onLangChange(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

/** Active-language string; falls back to the other table, then the key itself. */
export function t(key, ...args) {
  const value = translations[currentLang][key] ?? translations[DEFAULT_LANG][key] ?? translations.en[key];
  if (typeof value === 'function') return value(...args);
  return value ?? key;
}

/** Applies declarative bindings plus document language, direction and title. */
export function applyI18n(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
  root.querySelectorAll('[data-i18n-title]').forEach((el) => {
    el.title = t(el.dataset.i18nTitle);
  });
  root.querySelectorAll('[data-i18n-aria]').forEach((el) => {
    el.setAttribute('aria-label', t(el.dataset.i18nAria));
  });
  if (root === document) {
    document.documentElement.lang = currentLang;
    document.documentElement.dir = getDir();
    document.title = t('app.title');
  }
}
