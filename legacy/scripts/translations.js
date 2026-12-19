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
    'dist.help': 'توزيع الأنظمة المراقَبة حسب الحالة؛ النسب محسوبة من الأعداد ومجموعها يساوي إجمالي الأنظمة.',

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
    'traffic.help': 'حركة البيانات الواردة والصادرة على المحيط بالميغابت في الثانية خلال آخر 45 دقيقة (محاكاة).',

    'attacks.title': 'محاولات الهجوم',
    'attacks.subtitle': 'آخر 24 ساعة',
    'attacks.help': 'محاولات الهجوم المكتشفة خلال آخر 24 ساعة، ونسبة التغير مقارنة بالـ 24 ساعة التي سبقتها.',

    'availability.title': 'توفر الخدمات الحرجة',
    'availability.help': 'نسبة التوفر للخدمات الحرجة خلال نافذة المراقبة الحالية.',

    'kpi.title': 'مؤشرات الأداء الرئيسية',
    'kpi.availability': 'توفر الخدمات الحرجة',
    'kpi.tip.availability': (g, w) => `أخضر ≥ ${g}% · كهرماني ${w}–${g}% · أحمر < ${w}% (حدود عرض توضيحية)`,
    'kpi.tip.responseMs': (g, w) => `أخضر ≤ ${g} ms · كهرماني ${g}–${w} ms · أحمر > ${w} ms (حدود عرض توضيحية)`,
    'kpi.tip.utilization': (g, w) => `أخضر < ${g}% · كهرماني ${g}–${w}% · أحمر ≥ ${w}% (حدود عرض توضيحية)`,
    'kpi.state.healthy': 'ضمن الحد',
    'kpi.state.warning': 'منخفض الأداء',
    'kpi.state.critical': 'تجاوز الحد',
    'kpi.state.unavailable': 'لا توجد بيانات',
    'nav.soon': 'متاحة في مرحلة لاحقة',
    'kpi.response': 'متوسط الاستجابة',
    'kpi.utilization': 'استخدام الموارد',
    'kpi.help': 'توفر الخدمات الحرجة = متوسط توفر الخدمات الأربع. متوسط الاستجابة من مراقبة أداء التطبيقات. استخدام الموارد = متوسط استخدام المعالج للخوادم المُبلِّغة. الألوان وفق حدود عرض توضيحية قابلة للتهيئة.',
    'unit.ms': 'ms',

    'viz.infra': 'عرض البنية التحتية',
    'viz.topology': 'طوبولوجيا الشبكة الحية',
    'viz.legend.healthy': 'سليم',
    'viz.legend.warning': 'تحذير',
    'viz.legend.critical': 'حرج',
    'viz.legend.unavailable': 'غير متاح',
    'viz.legend.traffic': 'حركة بيانات',
    'viz.assetNav': 'مناطق البنية التحتية',
    'viz.railSummary': (h, n) => `${h} من ${n} مناطق سليمة`,
    'viz.help': 'اسحب للتدوير أو التحريك، مرّر للتكبير، انقر لتحديد أصل أو عقدة. اختر تنبيهًا لعرض الحادث. التبديل بين الوضعين يحافظ على التحديد والحادث. الأيقونات: Uicons من Flaticon.',
    'viz.scenario': 'سيناريو',

    'scenario.normal': 'تشغيل عادي',
    'scenario.dbOutage': 'تعطل قاعدة البيانات',
    'scenario.serverFailure': 'فشل خادم',
    'scenario.networkDisconnect': 'انقطاع الشبكة',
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

    'scenario.highLatency': 'ارتفاع زمن استجابة الشبكة',
    'scenario.serviceDegradation': 'تراجع أداء الخدمة',
    'sim.badge': 'وضع المحاكاة · بيانات تجريبية',
    'sim.badgeHelp': 'جميع البيانات المعروضة محاكاة لأغراض العرض وليست بيانات تشغيل حية.',

    'group.edge': 'الحافة',
    'group.security': 'الأمن',
    'group.datacenter': 'مركز البيانات',
    'group.apps': 'التطبيقات والخدمات',
    'group.campus': 'الشبكة المؤسسية',
    'group.wan': 'الفروع',

    'alert.highLatency': 'زمن استجابة مرتفع',
    'alert.highLatencyDesc': 'زمن استجابة مرتفع على روابط الشبكة المؤسسية والفروع',
    'alert.svcDegraded': 'تراجع أداء الخدمة',
    'alert.svcDegradedDesc': 'بطء في استجابة بوابة الموظفين وارتفاع معدل الأخطاء',
    'action.qosReview': 'طلب مراجعة جودة الخدمة للروابط (أداة خارجية)',
    'action.capacityReview': 'طلب مراجعة السعة (أداة خارجية)',

    'severity.critical': 'حرج',
    'severity.warning': 'تحذير',
    'severity.healthy': 'معلومات',
    'alertStatus.active': 'نشط',
    'alertStatus.investigating': 'قيد التحقيق',
    'alertStatus.monitoring': 'تحت المراقبة',
    'alertStatus.contained': 'تم احتواؤه',
    'alertStatus.resolved': 'تم حلّه',
    'confidence.confirmed': 'مؤكد',
    'confidence.high': 'ثقة عالية',
    'confidence.medium': 'مشتبه · ثقة متوسطة',
    'confidence.low': 'مشتبه · ثقة منخفضة',

    'source.firewall': 'سجلات الجدار الناري',
    'source.nms': 'نظام مراقبة الشبكة',
    'source.servers': 'مراقبة الخوادم',
    'source.apm': 'مراقبة أداء التطبيقات',
    'source.dbmon': 'مراقبة قواعد البيانات',
    'source.ids': 'مستشعرات IDS/IPS',
    'source.synthetic': 'الفحوصات الاصطناعية',

    'impact.none': 'لا تأثير تشغيلي — تم حظر الحركة قبل الوصول إلى الأنظمة الداخلية.',
    'impact.latency': 'بطء محتمل في الوصول إلى التطبيقات للمستخدمين في الشبكة المؤسسية والفروع.',
    'impact.perf': 'قد يتباطأ أداء التطبيقات المستضافة على هذا الرف.',
    'impact.restored': 'تمت استعادة الخدمة؛ يُراقَب الاستقرار.',
    'impact.db': 'نظام ERP ونظام الوثائق وبوابة الموظفين غير قادرة على قراءة البيانات أو كتابتها.',
    'impact.server': 'خوادم التطبيقات المستضافة على الرف 2 خارج الخدمة؛ السعة منخفضة.',
    'impact.net': 'المستخدمون في الشبكة المؤسسية والفروع لا يصلون إلى أنظمة مركز البيانات.',
    'impact.app': 'التطبيقات وخدمات المستخدمين غير متاحة للمستخدمين.',
    'impact.security': 'لم يُرصد تأثير تشغيلي حتى الآن. خطر محتمل على الأنظمة المكشوفة للإنترنت.',
    'impact.slow': 'استجابة بطيئة وأخطاء متقطعة لبعض المستخدمين.',

    'evidence.blockedSessions': 'جلسات محظورة',
    'evidence.sourceIps': 'عناوين المصدر',
    'evidence.rule': 'القاعدة',
    'evidence.latency': 'زمن الاستجابة الحالي',
    'evidence.baseline': 'خط الأساس',
    'evidence.packetLoss': 'فقد الحزم',
    'evidence.cpu': 'استخدام المعالج',
    'evidence.duration': 'المدة',
    'evidence.downtime': 'مدة الانقطاع',
    'evidence.failedChecks': 'فحوصات فاشلة',
    'evidence.connFailures': 'اتصالات فاشلة',
    'evidence.lastHeartbeat': 'آخر نبضة',
    'evidence.replication': 'النسخ المتماثل',
    'evidence.powerState': 'حالة الطاقة',
    'evidence.hostsDown': 'مضيفات متوقفة',
    'evidence.linkState': 'حالة الرابط',
    'evidence.unreachable': 'مواقع غير قابلة للوصول',
    'evidence.http5xx': 'استجابات 5xx',
    'evidence.signature': 'التوقيع',
    'evidence.sessions': 'جلسات مشبوهة',
    'evidence.responseP95': 'زمن الاستجابة P95',
    'evidence.errorRate': 'معدل الأخطاء',
    'value.stopped': 'متوقف',
    'value.off': 'مطفأ',
    'value.down': 'منقطع',

    'step.reviewFwLog': 'راجع سجل الجدار الناري للقاعدة المطابقة وعناوين المصدر.',
    'step.checkRepeat': 'تحقق من تكرار المحاولات من المصادر نفسها خلال 24 ساعة.',
    'step.confirmNoBypass': 'تأكد من عدم وجود حركة مماثلة سُمح بها عبر مسارات أخرى.',
    'step.checkUplinks': 'افحص حالة واستخدام روابط التوزيع والروابط الصاعدة.',
    'step.compareBaseline': 'قارن زمن الاستجابة الحالي بخط الأساس لنفس الفترة.',
    'step.checkChanges': 'راجع تغييرات الشبكة الأخيرة في نظام إدارة التغيير.',
    'step.topProcesses': 'حدد العمليات الأعلى استهلاكًا على المضيفات المتأثرة.',
    'step.checkWorkload': 'تحقق من مهام مجدولة أو أحمال غير معتادة.',
    'step.checkCapacity': 'راجع السعة المتاحة وحدود الموارد.',
    'step.verifyStable': 'تحقق من استقرار المؤشرات خلال الساعة القادمة.',
    'step.reviewRootCause': 'وثّق السبب الجذري في سجل الحوادث.',
    'step.checkDbCluster': 'افحص حالة عُقد مجموعة قواعد البيانات وسجلاتها.',
    'step.checkStorage': 'تحقق من مساحة التخزين ووصول الأقراص.',
    'step.checkDbNetwork': 'تحقق من الاتصال الشبكي بين التطبيقات وقواعد البيانات.',
    'step.notifyOwners': 'أبلغ مالكي التطبيقات المعتمدة.',
    'step.checkPower': 'تحقق من الطاقة ووحدات توزيع الطاقة للرف.',
    'step.checkHw': 'راجع تنبيهات العتاد من وحدة الإدارة.',
    'step.checkFailover': 'تأكد من انتقال الأحمال إلى المضيفات البديلة.',
    'step.checkCarrier': 'تواصل مع مزود الخدمة للتحقق من حالة الدائرة.',
    'step.checkWanQos': 'راجع سياسات جودة الخدمة وازدحام روابط الفروع.',
    'step.checkAppLogs': 'راجع سجلات التطبيق وأخطاء الاستجابة.',
    'step.checkDeploy': 'تحقق من عمليات النشر أو التغييرات الأخيرة.',
    'step.checkDeps': 'تحقق من حالة الخدمات المعتمَد عليها (قواعد البيانات، الهوية).',
    'step.reviewIdsEvent': 'راجع حدث IDS/IPS وتفاصيل التوقيع.',
    'step.correlateSiem': 'اربط الحدث بسجلات SIEM للأنظمة المستهدفة.',
    'step.checkTargets': 'حدد الأنظمة الداخلية التي استقبلت الحركة.',
    'step.escalateSoc': 'صعّد إلى فريق مركز العمليات الأمنية إذا تأكد النشاط.',

    'incident.title': 'تفاصيل الحادث',
    'incident.severity': 'الخطورة',
    'incident.status': 'الحالة',
    'incident.confidence': 'ثقة الكشف',
    'incident.source': 'مصدر الكشف',
    'incident.assets': 'الأصول المتأثرة',
    'incident.detected': 'وقت الكشف',
    'incident.description': 'الوصف',
    'incident.impact': 'التأثير التشغيلي المحتمل',
    'incident.evidence': 'الأدلة المتاحة',
    'incident.steps': 'خطوات التحقيق المقترحة',
    'incident.external': 'نظام الإدارة الخارجي',
    'incident.notConfigured': 'غير مُعدّ',
    'incident.open': 'فتح في أداة الإدارة ←',
    'incident.path': 'المسار المتأثر',
    'incident.pathObserved': 'حركة رصدها المصدر على هذه الروابط — ليس مسار هجوم مؤكدًا.',
    'incident.pathFailed': 'روابط أبلغ المصدر عن فشلها.',
    'incident.pathDegraded': 'روابط أبلغ المصدر عن تراجع أدائها.',
    'incident.noPath': 'لا يتوفر مسار متأثر في بيانات المصدر.',
    'incident.focus': 'وضع تركيز الحادث',
    'incident.exit': 'إنهاء التركيز',
    'incident.healthNote': 'خطورة التنبيه منفصلة عن صحة الأصل.',
    'incident.show': 'عرض الحادث على الخريطة',

    'details.category': 'الفئة',
    'details.health': 'الصحة الحالية',
    'details.area': 'منطقة البنية التحتية',
    'details.connected': 'الأصول المتصلة',
    'details.related': 'الحوادث النشطة المرتبطة',
    'details.lastCheck': 'آخر فحص صحة ناجح',
    'details.freshness': 'حداثة البيانات',
    'details.members': 'الأنظمة المُبلِّغة',
    'details.metrics': 'المؤشرات التشغيلية',
    'details.more': (n) => `و${n} أخرى`,
    'details.membersOf': (a, b) => `${a} من ${b}`,
    'freshness.live': 'محدّثة',
    'freshness.stale': 'قديمة',
    'freshness.unavailable': 'لا توجد قياسات',
    'data.missing': 'غير مُبلَّغ',
    'data.unavailable': 'غير متاح',
    'data.simulated': 'بيانات محاكاة',
    'metric.availability': 'التوفر',
    'metric.responseMs': 'زمن الاستجابة',
    'metric.cpu': 'استخدام المعالج',
    'metric.mem': 'استخدام الذاكرة',
    'metric.trafficMbps': 'حركة الشبكة',
    'time.secondsAgo': (n) => (n < 60 ? `منذ ${n} ث` : arMinutesAgo(Math.round(n / 60))),
    'unit.mbps': 'Mbps',
    'unit.minutes': (n) => `${n} د`,
    'unit.seconds': (n) => `${n} ث`,

    'device.edgeRouter': 'موجّه الحافة',
    'device.coreSwitch': 'مبدّل النواة',
    'device.torSwitch': 'مبدّل أعلى الرف',
    'device.distSwitch': 'مبدّل التوزيع',
    'device.accessSwitch': 'مبدّل الوصول',
    'device.accessPoint': 'نقطة وصول لاسلكية',
    'device.branchRouter': 'موجّه فرع',
    'device.branchSwitch': 'مبدّل فرع',
    'device.firewallNode': 'عقدة جدار ناري',
    'device.idsSensor': 'مستشعر IDS/IPS',
    'device.vpnGateway': 'بوابة VPN',
    'device.branchFirewall': 'جدار ناري للفرع',
    'device.rack': 'رف خوادم',
    'device.dbServer': 'خادم قاعدة بيانات',
    'device.appServer': 'خادم تطبيقات',
    'device.systemServer': 'خادم الأنظمة الأساسية',
    'device.serviceNode': 'عقدة خدمة',

    'viz.reset': 'إعادة ضبط العرض',
    'viz.legend.path': 'مسار الحادث',
    'traffic.axis': 'Mbps',
    'attacks.compare': 'مقارنة بالـ 24 ساعة السابقة',
    'dist.total': 'الإجمالي',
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
    'dist.help': 'Monitored systems by status; percentages are computed from the counts, which add up to Total Systems.',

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
    'traffic.help': 'Perimeter inbound and outbound traffic in megabits per second over the last 45 minutes (simulated).',

    'attacks.title': 'Attack Attempts',
    'attacks.subtitle': 'Last 24 hours',
    'attacks.help': 'Attack attempts detected in the last 24 hours, and the change compared with the preceding 24 hours.',

    'availability.title': 'Critical Service Availability',
    'availability.help': 'Availability percentage for critical services in the current monitoring window.',

    'kpi.title': 'Key Performance Indicators',
    'kpi.availability': 'Critical Services Availability',
    'kpi.tip.availability': (g, w) => `Green ≥ ${g}% · Amber ${w}–${g}% · Red < ${w}% (demonstration thresholds)`,
    'kpi.tip.responseMs': (g, w) => `Green ≤ ${g} ms · Amber ${g}–${w} ms · Red > ${w} ms (demonstration thresholds)`,
    'kpi.tip.utilization': (g, w) => `Green < ${g}% · Amber ${g}–${w}% · Red ≥ ${w}% (demonstration thresholds)`,
    'kpi.state.healthy': 'Within target',
    'kpi.state.warning': 'Degraded',
    'kpi.state.critical': 'Out of target',
    'kpi.state.unavailable': 'No data',
    'nav.soon': 'Available in a later phase',
    'kpi.response': 'Avg Response Time',
    'kpi.utilization': 'Resource Utilization',
    'kpi.help': 'Critical services availability = mean availability of the four critical services. Average response from APM. Resource utilization = mean CPU of reporting servers. Colours use configurable demonstration thresholds.',
    'unit.ms': 'ms',

    'viz.infra': 'Infrastructure View',
    'viz.topology': 'Live Network Topology',
    'viz.legend.healthy': 'Healthy',
    'viz.legend.warning': 'Warning',
    'viz.legend.critical': 'Critical',
    'viz.legend.unavailable': 'Unavailable',
    'viz.legend.traffic': 'Traffic',
    'viz.assetNav': 'Infrastructure areas',
    'viz.railSummary': (h, n) => `${h} of ${n} areas healthy`,
    'viz.help': 'Drag to rotate or pan, scroll to zoom, click an asset or node to select it. Select an alert to show the incident. Switching modes keeps the selection and incident. Icons: Uicons by Flaticon.',
    'viz.scenario': 'Scenario',

    'scenario.normal': 'Normal operations',
    'scenario.dbOutage': 'Database outage',
    'scenario.serverFailure': 'Server failure',
    'scenario.networkDisconnect': 'Network interruption',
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

    'scenario.highLatency': 'High network latency',
    'scenario.serviceDegradation': 'Service degradation',
    'sim.badge': 'Simulation mode · demo data',
    'sim.badgeHelp': 'All data shown is simulated for demonstration and is not live production data.',

    'group.edge': 'Edge',
    'group.security': 'Security',
    'group.datacenter': 'Data Center',
    'group.apps': 'Applications & Services',
    'group.campus': 'Corporate Network',
    'group.wan': 'Branches',

    'alert.highLatency': 'High Network Latency',
    'alert.highLatencyDesc': 'Elevated latency on corporate network and branch links',
    'alert.svcDegraded': 'Service Degradation',
    'alert.svcDegradedDesc': 'Employee portal responding slowly with elevated error rate',
    'action.qosReview': 'Link QoS review requested (external tool)',
    'action.capacityReview': 'Capacity review requested (external tool)',

    'severity.critical': 'Critical',
    'severity.warning': 'Warning',
    'severity.healthy': 'Info',
    'alertStatus.active': 'Active',
    'alertStatus.investigating': 'Investigating',
    'alertStatus.monitoring': 'Monitoring',
    'alertStatus.contained': 'Contained',
    'alertStatus.resolved': 'Resolved',
    'confidence.confirmed': 'Confirmed',
    'confidence.high': 'High confidence',
    'confidence.medium': 'Suspected · medium',
    'confidence.low': 'Suspected · low',

    'source.firewall': 'Firewall logs',
    'source.nms': 'Network monitoring (NMS)',
    'source.servers': 'Server monitoring',
    'source.apm': 'Application performance monitoring',
    'source.dbmon': 'Database monitoring',
    'source.ids': 'IDS/IPS sensors',
    'source.synthetic': 'Synthetic checks',

    'impact.none': 'No operational impact — traffic was blocked before reaching internal systems.',
    'impact.latency': 'Possible slow access to applications for corporate and branch users.',
    'impact.perf': 'Applications hosted on this rack may respond slowly.',
    'impact.restored': 'Service restored; stability is being monitored.',
    'impact.db': 'ERP, Document System and Employee Portal cannot read or write data.',
    'impact.server': 'Application servers hosted on rack 2 are offline; capacity is reduced.',
    'impact.net': 'Corporate and branch users cannot reach data center systems.',
    'impact.app': 'Applications and user services are unavailable to users.',
    'impact.security': 'No operational impact observed yet. Potential risk to internet-facing systems.',
    'impact.slow': 'Slow responses and intermittent errors for some users.',

    'evidence.blockedSessions': 'Blocked sessions',
    'evidence.sourceIps': 'Source addresses',
    'evidence.rule': 'Rule',
    'evidence.latency': 'Current latency',
    'evidence.baseline': 'Baseline',
    'evidence.packetLoss': 'Packet loss',
    'evidence.cpu': 'CPU utilization',
    'evidence.duration': 'Duration',
    'evidence.downtime': 'Downtime',
    'evidence.failedChecks': 'Failed checks',
    'evidence.connFailures': 'Failed connections',
    'evidence.lastHeartbeat': 'Last heartbeat',
    'evidence.replication': 'Replication',
    'evidence.powerState': 'Power state',
    'evidence.hostsDown': 'Hosts down',
    'evidence.linkState': 'Link state',
    'evidence.unreachable': 'Unreachable sites',
    'evidence.http5xx': '5xx responses',
    'evidence.signature': 'Signature',
    'evidence.sessions': 'Suspicious sessions',
    'evidence.responseP95': 'P95 response time',
    'evidence.errorRate': 'Error rate',
    'value.stopped': 'Stopped',
    'value.off': 'Off',
    'value.down': 'Down',

    'step.reviewFwLog': 'Review the firewall log for the matching rule and source addresses.',
    'step.checkRepeat': 'Check for repeated attempts from the same sources in the last 24 h.',
    'step.confirmNoBypass': 'Confirm no similar traffic was allowed through other paths.',
    'step.checkUplinks': 'Check status and utilization of distribution and uplink ports.',
    'step.compareBaseline': 'Compare current latency with the baseline for the same period.',
    'step.checkChanges': 'Review recent network changes in the change-management system.',
    'step.topProcesses': 'Identify the top resource-consuming processes on affected hosts.',
    'step.checkWorkload': 'Check for scheduled jobs or unusual workload.',
    'step.checkCapacity': 'Review available capacity and resource limits.',
    'step.verifyStable': 'Verify indicators stay stable over the next hour.',
    'step.reviewRootCause': 'Record the root cause in the incident log.',
    'step.checkDbCluster': 'Inspect database cluster node status and logs.',
    'step.checkStorage': 'Check storage capacity and disk access.',
    'step.checkDbNetwork': 'Verify network connectivity between applications and databases.',
    'step.notifyOwners': 'Notify owners of dependent applications.',
    'step.checkPower': 'Check rack power and PDUs.',
    'step.checkHw': 'Review hardware alerts from the management controller.',
    'step.checkFailover': 'Confirm workloads failed over to standby hosts.',
    'step.checkCarrier': 'Contact the carrier to verify circuit status.',
    'step.checkWanQos': 'Review QoS policies and branch link congestion.',
    'step.checkAppLogs': 'Review application logs and error responses.',
    'step.checkDeploy': 'Check recent deployments or configuration changes.',
    'step.checkDeps': 'Check dependent services (databases, identity).',
    'step.reviewIdsEvent': 'Review the IDS/IPS event and signature details.',
    'step.correlateSiem': 'Correlate with SIEM logs for the targeted systems.',
    'step.checkTargets': 'Identify internal systems that received the traffic.',
    'step.escalateSoc': 'Escalate to the SOC team if the activity is confirmed.',

    'incident.title': 'Incident Details',
    'incident.severity': 'Severity',
    'incident.status': 'Status',
    'incident.confidence': 'Detection confidence',
    'incident.source': 'Detection source',
    'incident.assets': 'Affected assets',
    'incident.detected': 'Detected',
    'incident.description': 'Description',
    'incident.impact': 'Potential operational impact',
    'incident.evidence': 'Available evidence',
    'incident.steps': 'Recommended investigation steps',
    'incident.external': 'External management system',
    'incident.notConfigured': 'Not configured',
    'incident.open': 'Open in management tool →',
    'incident.path': 'Affected path',
    'incident.pathObserved': 'Traffic observed by the source on these links — not a confirmed attack route.',
    'incident.pathFailed': 'Links reported as failed by the source.',
    'incident.pathDegraded': 'Links reported as degraded by the source.',
    'incident.noPath': 'No affected path is available in the source data.',
    'incident.focus': 'Incident focus',
    'incident.exit': 'Exit focus',
    'incident.healthNote': 'Alert severity is independent of asset health.',
    'incident.show': 'Show incident on map',

    'details.category': 'Category',
    'details.health': 'Current health',
    'details.area': 'Infrastructure area',
    'details.connected': 'Connected assets',
    'details.related': 'Related active incidents',
    'details.lastCheck': 'Last successful health check',
    'details.freshness': 'Data freshness',
    'details.members': 'Reporting systems',
    'details.metrics': 'Operational metrics',
    'details.more': (n) => `+${n} more`,
    'details.membersOf': (a, b) => `${a} of ${b}`,
    'freshness.live': 'Current',
    'freshness.stale': 'Stale',
    'freshness.unavailable': 'No telemetry',
    'data.missing': 'Not reported',
    'data.unavailable': 'Unavailable',
    'data.simulated': 'Simulated data',
    'metric.availability': 'Availability',
    'metric.responseMs': 'Response time',
    'metric.cpu': 'CPU utilization',
    'metric.mem': 'Memory utilization',
    'metric.trafficMbps': 'Network traffic',
    'time.secondsAgo': (n) => (n < 60 ? `${n} s ago` : enMinutesAgo(Math.round(n / 60))),
    'unit.mbps': 'Mbps',
    'unit.minutes': (n) => `${n} min`,
    'unit.seconds': (n) => `${n} s`,

    'device.edgeRouter': 'Edge router',
    'device.coreSwitch': 'Core switch',
    'device.torSwitch': 'Top-of-rack switch',
    'device.distSwitch': 'Distribution switch',
    'device.accessSwitch': 'Access switch',
    'device.accessPoint': 'Wireless access point',
    'device.branchRouter': 'Branch router',
    'device.branchSwitch': 'Branch switch',
    'device.firewallNode': 'Firewall node',
    'device.idsSensor': 'IDS/IPS sensor',
    'device.vpnGateway': 'VPN gateway',
    'device.branchFirewall': 'Branch firewall',
    'device.rack': 'Server rack',
    'device.dbServer': 'Database server',
    'device.appServer': 'Application server',
    'device.systemServer': 'Core systems server',
    'device.serviceNode': 'Service node',

    'viz.reset': 'Reset view',
    'viz.legend.path': 'Incident path',
    'traffic.axis': 'Mbps',
    'attacks.compare': 'vs previous 24 h',
    'dist.total': 'Total',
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
