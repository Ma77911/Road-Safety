import { useEffect, useState } from 'react';

export type Lang = 'en' | 'ar';

export function getSavedLang(): Lang {
  return (localStorage.getItem('road_safety_lang') as Lang) || 'ar';
}

export function useLang(): Lang {
  const [lang, setLang] = useState<Lang>(() => getSavedLang());

  useEffect(() => {
    const handler = (e: Event) => {
      const next = (e as CustomEvent<Lang>).detail || getSavedLang();
      setLang(next);
    };
    window.addEventListener('road_safety_lang_change', handler);
    return () => window.removeEventListener('road_safety_lang_change', handler);
  }, []);

  return lang;
}

export const translations = {
  en: {
    nav: {
      dashboard: 'Dashboard',
      hazards: 'Hazard Management',
      map: 'Hazard Map',
      users: 'User Management',
      community: 'Community Management',
      verification: 'Verification Requests',
      'ai-monitoring': 'AI Monitoring',
      notifications: 'Notifications',
      settings: 'Settings',
      adminConsole: 'Admin Console',
    },
    settings: {
      title: 'Settings',
      subtitle: 'Manage your admin identity, security, and workspace preferences.',
      saveChanges: 'Save changes',
      saved: 'Settings saved!',
      tabs: {
        profile: 'Profile',
        security: 'Security',
        preferences: 'Preferences',
      },
      adminProfile: 'Admin profile',
      roleWorkspace: 'Super admin · Aswan workspace',
      changePhoto: 'Change photo',
      firstName: 'First name',
      lastName: 'Last name',
      adminEmail: 'Admin email',
      passwordSecurity: 'Password & security',
      twoFaEnabled: '2FA enabled',
      currentPassword: 'Current password',
      newPassword: 'New password',
      newPasswordPlaceholder: 'Minimum 12 characters',
      confirmPassword: 'Confirm password',
      confirmPasswordPlaceholder: 'Re-enter new password',
      updatePassword: 'Update password',
      lastPasswordChange: 'Last password change: 22 May 2025',
      activeSession: 'Active session: Chrome on Windows · Aswan, Egypt',
      preferences: 'Preferences',
      notificationDelivery: 'NOTIFICATION DELIVERY',
      inAppTitle: 'In-app notifications',
      inAppDesc: 'Receive alerts in the admin console',
      emailDigestTitle: 'Email digest',
      emailDigestDesc: 'Daily summary of outstanding cases',
      criticalAlertsTitle: 'Critical system alerts',
      criticalAlertsDesc: 'Email immediately when action is needed',
      communityReportsTitle: 'Community reports',
      communityReportsDesc: 'Notify me when posts are reported',
      regionalPreferences: 'REGIONAL PREFERENCES',
      language: 'Language',
      timezone: 'Time zone',
    },
  },
  ar: {
    nav: {
      dashboard: 'لوحة التحكم',
      hazards: 'إدارة المخاطر',
      map: 'خريطة المخاطر',
      users: 'إدارة المستخدمين',
      community: 'إدارة المجتمع',
      verification: 'طلبات التحقق',
      'ai-monitoring': 'مراقبة الذكاء الاصطناعي',
      notifications: 'الإشعارات',
      settings: 'الإعدادات',
      adminConsole: 'لوحة الإدارة',
    },
    settings: {
      title: 'الإعدادات',
      subtitle: 'إدارة بيانات المشرف والأمان وتفضيلات مساحة العمل.',
      saveChanges: 'حفظ التغييرات',
      saved: 'تم حفظ الإعدادات!',
      tabs: {
        profile: 'الملف الشخصي',
        security: 'الأمان',
        preferences: 'التفضيلات',
      },
      adminProfile: 'ملف المشرف',
      roleWorkspace: 'مشرف عام · مساحة عمل أسوان',
      changePhoto: 'تغيير الصورة',
      firstName: 'الاسم الأول',
      lastName: 'الاسم الأخير',
      adminEmail: 'بريد المشرف',
      passwordSecurity: 'كلمة المرور والأمان',
      twoFaEnabled: 'المصادقة الثنائية مفعلة',
      currentPassword: 'كلمة المرور الحالية',
      newPassword: 'كلمة المرور الجديدة',
      newPasswordPlaceholder: '12 حرفاً على الأقل',
      confirmPassword: 'تأكيد كلمة المرور',
      confirmPasswordPlaceholder: 'أعد إدخال كلمة المرور الجديدة',
      updatePassword: 'تحديث كلمة المرور',
      lastPasswordChange: 'آخر تغيير لكلمة المرور: 22 مايو 2025',
      activeSession: 'الجلسة النشطة: Chrome على Windows · أسوان، مصر',
      preferences: 'التفضيلات',
      notificationDelivery: 'توصيل الإشعارات',
      inAppTitle: 'إشعارات داخل التطبيق',
      inAppDesc: 'استلام التنبيهات في لوحة الإدارة',
      emailDigestTitle: 'ملخص البريد الإلكتروني',
      emailDigestDesc: 'ملخص يومي للحالات المعلقة',
      criticalAlertsTitle: 'تنبيهات النظام الحرجة',
      criticalAlertsDesc: 'إرسال بريد فوري عند الحاجة لإجراء',
      communityReportsTitle: 'بلاغات المجتمع',
      communityReportsDesc: 'إشعاري عند الإبلاغ عن منشورات',
      regionalPreferences: 'التفضيلات الإقليمية',
      language: 'اللغة',
      timezone: 'المنطقة الزمنية',
    },
  },
} as const;

const arDict: Record<string, string> = {
  'Disputed hazard needs review': 'خطر متنازع عليه يحتاج مراجعة',
  'Mariam Adel says hazard HZ-2839 has been repaired.': 'مريم عادل تقول إن الخطر HZ-2839 تم إصلاحه.',
  'Hazard dispute': 'نزاع خطر',
  'Needs review': 'يحتاج مراجعة',
  'Hazard disputed': 'خطر متنازع عليه',
  'New verification request': 'طلب تحقق جديد',
  'Nour Ahmed submitted a verification application.': 'نور أحمد قدّمت طلب توثيق.',
  'Verification': 'التحقق',
  'Community post reported': 'تم الإبلاغ عن منشور مجتمع',
  'PS-1048 received 3 reports for unsafe advice.': 'PS-1048 تلقى 3 بلاغات لنصيحة غير آمنة.',
  'Reported post': 'منشور مبلغ عنه',
  'Low-confidence detection flagged': 'تم تمييز اكتشاف منخفض الثقة',
  'DT-8919 · Road damage · AI confidence 61.4%.': 'DT-8919 · تلف طريق · ثقة الذكاء الاصطناعي 61.4%.',
  'AI exception': 'استثناء ذكاء اصطناعي',
  'Automatic resolution completed': 'اكتمل الحل التلقائي',
  'HZ-2784 resolved after repeated clear-road evidence.': 'HZ-2784 تم حله بعد تكرار أدلة خلو الطريق.',
  'Auto resolved': 'محلول تلقائياً',
  'Scheduled pipeline check complete': 'اكتمل فحص النظام المجدول',
  'Detection and duplicate matching services are healthy.': 'خدمات الاكتشاف ومطابقة التكرار تعمل بشكل سليم.',
  'System alert': 'تنبيه نظام',
  'Original decision': 'القرار الأصلي',
  'Auto approved': 'معتمد تلقائياً',
  'AI confidence': 'ثقة الذكاء الاصطناعي',
  'Severity': 'الخطورة',
  'High': 'عالية',
  'Resolution': 'الحل',
  'Evidence required': 'مطلوب دليل',
  'Open hazard review': 'فتح مراجعة الخطر',
  'Open verification review': 'فتح مراجعة التحقق',
  'Open post review': 'فتح مراجعة المنشور',
  'Open AI monitoring': 'فتح مراقبة الذكاء الاصطناعي',
  'View hazard log': 'عرض سجل الخطر',
  'Open system status': 'فتح حالة النظام',
};

export function tr(text: string, isAr: boolean): string {
  if (!isAr) return text;
  return arDict[text] || text;
}

Object.assign(arDict, {
  'Flagged': 'مبلغ عنه',
  'Published': 'منشور',
  'Reported': 'مبلغ عنه',
  'Hidden': 'مخفي',
  'Under review': 'قيد المراجعة',
  'Active': 'نشط',
  'Suspended': 'موقوف',
  'Disputed': 'متنازع عليه',
  'Resolved': 'محلول',
  'Pending': 'قيد الانتظار',
  'Verified': 'موثق',
  'Escalated': 'مصعّد',
  'Verified user': 'مستخدم موثق',
  'Normal user': 'مستخدم عادي',
  'Admin user': 'مشرف',
  'Pothole': 'حفرة',
  'Speed bump': 'مطب صناعي',
  'Speed Bump': 'مطب صناعي',
  'Road damage': 'تلف طريق',
  'Road Damage': 'تلف طريق',
  'Flooding': 'تجمع مياه',
  'View →': 'عرض ←',
  'View details →': 'عرض التفاصيل ←',
  'Edit account': 'تعديل الحساب',
  'View verification': 'عرض التوثيق',
  'Suspend': 'إيقاف',
  'Unsuspend': 'إلغاء الإيقاف',
  'Deactivate': 'تعطيل',
  'User profile': 'ملف المستخدم',
  'All users': 'كل المستخدمين',
  'Normal': 'عادي',
  'Admins': 'المشرفون',
  'Export report': 'تصدير التقرير',
});

Object.assign(arDict, {
  'Medium': 'متوسطة',
  'Critical': 'حرجة',
  'Low': 'منخفضة',
  'Live': 'مباشر',
});
