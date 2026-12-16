import { useEffect, useRef, useState } from 'react';
import { Badge } from '../components/Badge';
import { getSavedLang, translations, type Lang } from '../i18n';
import { api } from '../api/client';

interface ToggleRowProps {
  title: string;
  description: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}

function ToggleRow({ title, description, checked, onChange }: ToggleRowProps) {
  return (
    <div className="flex items-center justify-between py-3.5">
      <div>
        <div className="text-[13px] font-medium text-[#171c25]">{title}</div>
        <div className="text-[11px] text-[#667085] mt-0.5">{description}</div>
      </div>
      <button
        type="button"
        role="switch"
        dir="ltr"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`w-9 h-5 rounded-full transition-colors relative cursor-pointer shrink-0 ${
          checked ? 'bg-[#fbc002]' : 'bg-[#d9e0ea]'
        }`}
      >
        <span
          className={`block w-4 h-4 rounded-full bg-white shadow-sm transition-transform absolute top-0.5 ${
            checked ? 'translate-x-4.5' : 'translate-x-0.5'
          }`}
        />
      </button>
    </div>
  );
}

export function SettingsPage() {
  const [userId, setUserId] = useState<string>('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('/admin-avatar.jpg');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [currentPassword, setCurrentPassword] = useState('••••••••••••');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [inAppNotifications, setInAppNotifications] = useState(true);
  const [emailDigest, setEmailDigest] = useState(true);
  const [criticalAlerts, setCriticalAlerts] = useState(true);
  const [communityReports, setCommunityReports] = useState(false);
  const [language, setLanguage] = useState<Lang>(() => getSavedLang());
  const [timezone, setTimezone] = useState('Africa / Cairo (UTC+03:00)');

  const [saved, setSaved] = useState(false);
  const t = translations[language].settings;

  useEffect(() => {
    api.getMe()
      .then((res: any) => {
        const u = res?.user || res;
        if (u?._id || u?.id) setUserId(String(u._id || u.id));
        if (u?.fullName) {
          const parts = String(u.fullName).trim().split(/\s+/);
          setFirstName(parts[0] || '');
          setLastName(parts.slice(1).join(' '));
        }
        if (u?.email) setAdminEmail(u.email);
        if (u?.profileImage) setAvatarUrl(u.profileImage);
      })
      .catch(() => {});
  }, []);

  const handleLanguageChange = (lang: Lang) => {
    setLanguage(lang);
    localStorage.setItem('road_safety_lang', lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    window.dispatchEvent(new CustomEvent('road_safety_lang_change', { detail: lang }));
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAvatarUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    const fullName = `${firstName} ${lastName}`.trim();
    if (userId && fullName) {
      try {
        await api.updateAdminUser(userId, { fullName });
      } catch {
        // Keep UI responsive even if optional fields fail
      }
    }
    window.dispatchEvent(new CustomEvent('road_safety_profile_updated', { detail: { fullName, avatarUrl } }));
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold text-[#171c25] tracking-tight leading-[1.3]">
            {t.title}
          </h1>
          <p className="text-[13px] text-[#667085] mt-1">
            {t.subtitle}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {saved && (
            <span className="text-[13px] font-medium text-[#217a4d]">{t.saved}</span>
          )}
          <button
            type="button"
            onClick={handleSave}
            className="h-[40px] px-6 bg-[#fbc002] hover:bg-[#e5af02] border border-[#fbc002] rounded-[8px] text-[13px] font-semibold text-[#171c25] transition-colors cursor-pointer"
          >
            {t.saveChanges}
          </button>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column */}
        <div className="lg:col-span-7 space-y-6">
          {/* Admin profile */}
          <div className="bg-white border border-[#e7eaf0] rounded-[12px] p-5 space-y-5">
            <h2 className="text-[16px] font-semibold text-[#171c25]">{t.adminProfile}</h2>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <img
                  src={avatarUrl}
                  alt={`${firstName} ${lastName}`.trim() || 'Admin'}
                  className="w-16 h-16 rounded-full object-cover border border-[#e7eaf0]"
                />
                <div>
                  <div className="text-[16px] font-semibold text-[#171c25]">
                    {firstName} {lastName}
                  </div>
                </div>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="h-[40px] px-5 bg-white border border-[#e7eaf0] hover:bg-[#f7f8fa] rounded-[8px] text-[13px] font-semibold text-[#171c25] cursor-pointer"
              >
                {t.changePhoto}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] font-medium text-[#171c25] mb-1.5">
                  {t.firstName}
                </label>
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full h-[40px] px-3 bg-white border border-[#e7eaf0] rounded-[8px] text-[13px] text-[#171c25] outline-none focus:border-[#171c25]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#171c25] mb-1.5">
                  {t.lastName}
                </label>
                <input
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full h-[40px] px-3 bg-white border border-[#e7eaf0] rounded-[8px] text-[13px] text-[#171c25] outline-none focus:border-[#171c25]"
                />
              </div>
            </div>

            <div className="flex items-center gap-8 pt-1 text-[12px]">
              <span className="font-medium text-[#667085]">{t.adminEmail}</span>
              <span className="text-[#171c25]">{adminEmail || '—'}</span>
            </div>
          </div>

          {/* Password & security */}
          <div className="bg-white border border-[#e7eaf0] rounded-[12px] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-semibold text-[#171c25]">{t.passwordSecurity}</h2>
              <Badge variant="success">{t.twoFaEnabled}</Badge>
            </div>

            <div>
              <label className="block text-[12px] font-medium text-[#171c25] mb-1.5">
                {t.currentPassword}
              </label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full h-[40px] px-3 bg-white border border-[#e7eaf0] rounded-[8px] text-[13px] text-[#171c25] outline-none focus:border-[#171c25]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] font-medium text-[#171c25] mb-1.5">
                  {t.newPassword}
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={t.newPasswordPlaceholder}
                  className="w-full h-[40px] px-3 bg-white border border-[#e7eaf0] rounded-[8px] text-[13px] text-[#171c25] placeholder:text-[#667085] outline-none focus:border-[#171c25]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#171c25] mb-1.5">
                  {t.confirmPassword}
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder={t.confirmPasswordPlaceholder}
                  className="w-full h-[40px] px-3 bg-white border border-[#e7eaf0] rounded-[8px] text-[13px] text-[#171c25] placeholder:text-[#667085] outline-none focus:border-[#171c25]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button
                type="button"
                onClick={handleSave}
                className="h-[40px] px-5 bg-white border border-[#e7eaf0] hover:bg-[#f7f8fa] rounded-[8px] text-[13px] font-semibold text-[#171c25] cursor-pointer"
              >
                {t.updatePassword}
              </button>
              <span className="text-[11px] text-[#667085]">
                {t.lastPasswordChange}
              </span>
            </div>
          </div>
        </div>

        {/* Right Column: Preferences */}
        <div className="lg:col-span-5 bg-white border border-[#e7eaf0] rounded-[12px] p-5">
          <h2 className="text-[16px] font-semibold text-[#171c25] mb-4">{t.preferences}</h2>

          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#667085] mb-1">
            {t.notificationDelivery}
          </div>

          <div className="divide-y divide-[#e7eaf0]">
            <ToggleRow
              title={t.inAppTitle}
              description={t.inAppDesc}
              checked={inAppNotifications}
              onChange={setInAppNotifications}
            />
            <ToggleRow
              title={t.emailDigestTitle}
              description={t.emailDigestDesc}
              checked={emailDigest}
              onChange={setEmailDigest}
            />
            <ToggleRow
              title={t.criticalAlertsTitle}
              description={t.criticalAlertsDesc}
              checked={criticalAlerts}
              onChange={setCriticalAlerts}
            />
            <ToggleRow
              title={t.communityReportsTitle}
              description={t.communityReportsDesc}
              checked={communityReports}
              onChange={setCommunityReports}
            />
          </div>

          <div className="border-t border-[#e7eaf0] mt-2 pt-5 space-y-4">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#667085]">
              {t.regionalPreferences}
            </div>

            <div>
              <label className="block text-[12px] font-medium text-[#171c25] mb-1.5">
                {t.language}
              </label>
              <select
                value={language}
                onChange={(e) => handleLanguageChange(e.target.value as 'en' | 'ar')}
                className="w-full h-[40px] px-3 bg-white border border-[#e7eaf0] rounded-[8px] text-[13px] text-[#667085] outline-none focus:border-[#171c25] cursor-pointer"
              >
                <option value="en">English</option>
                <option value="ar">العربية (Arabic)</option>
              </select>
            </div>

            <div>
              <label className="block text-[12px] font-medium text-[#171c25] mb-1.5">
                {t.timezone}
              </label>
              <select
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full h-[40px] px-3 bg-white border border-[#e7eaf0] rounded-[8px] text-[13px] text-[#667085] outline-none focus:border-[#171c25] cursor-pointer"
              >
                <option value="Africa / Cairo (UTC+03:00)">Africa / Cairo (UTC+03:00)</option>
                <option value="Asia / Riyadh (UTC+03:00)">Asia / Riyadh (UTC+03:00)</option>
                <option value="UTC (UTC+00:00)">UTC (UTC+00:00)</option>
              </select>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
