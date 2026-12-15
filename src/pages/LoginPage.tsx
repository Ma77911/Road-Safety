import { useState, type FormEvent } from 'react';
import { Lock, Mail, AlertCircle, Eye, EyeOff } from 'lucide-react';
import { api, setToken, type AuthUser } from '../api/client';
import { useLang } from '../i18n';

interface LoginPageProps {
  onSuccess: (user: AuthUser) => void;
}

export function LoginPage({ onSuccess }: LoginPageProps) {
  const isAr = useLang() === 'ar';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.login(email.trim(), password);
      if (res.user?.role !== 'admin') {
        setError(
          isAr
            ? 'هذا الحساب ليس لديه صلاحية أدمن (admin).'
            : 'This account does not have admin privileges.'
        );
        setLoading(false);
        return;
      }
      setToken(res.token);
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : isAr ? 'فشل تسجيل الدخول' : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f7f8fa] p-4">
      <div className="w-full max-w-4xl bg-white rounded-3xl border border-[#e7eaf0] shadow-lg overflow-hidden grid grid-cols-1 md:grid-cols-2">
        {/* Left / Brand Side (Splash Screen Style) */}
        <div className="bg-[#fbc002] p-8 flex flex-col items-center justify-between text-center relative overflow-hidden min-h-[260px] md:min-h-[480px]">
          <div className="mt-6 flex flex-col items-center gap-4 z-10">
            <img
              src="/road-safety-logo.png"
              alt="Road Safety"
              className="w-28 h-28 rounded-2xl object-contain"
            />
            <div className="text-[32px] font-extrabold tracking-tight leading-none">
              <span className="text-white drop-shadow-[0_2px_2px_rgba(0,0,0,0.65)]">Road </span>
              <span className="text-[#171c25]">Safety</span>
            </div>
            <p className="text-[13px] font-semibold text-[#171c25]/80 max-w-xs">
              {isAr
                ? 'نظام إدارة السلامة المرورية ومراقبة المخاطر بالذكاء الاصطناعي'
                : 'AI-Powered Road Hazard Monitoring & Admin Console'}
            </p>
          </div>

          {/* Road graphic at bottom */}
          <svg
            viewBox="0 0 320 120"
            className="w-full max-w-[300px] mt-6 -mb-8 z-0"
            xmlns="http://www.w3.org/2000/svg"
          >
            <polygon points="105,0 215,0 320,120 0,120" fill="#171c25" />
            <polygon points="112,0 118,0 20,120 8,120" fill="#fbc002" />
            <polygon points="202,0 208,0 312,120 300,120" fill="#fbc002" />
            <line
              x1="160"
              y1="6"
              x2="160"
              y2="118"
              stroke="#fbc002"
              strokeWidth="6"
              strokeDasharray="16 12"
            />
          </svg>
        </div>

        {/* Right / Login Form Side (New Account Screen Style) */}
        <div className="p-8 md:p-10 flex flex-col justify-center">
          <div className="mb-6 text-center md:text-start">
            <h1 className="text-[24px] font-bold text-[#fbc002]">
              {isAr ? 'تسجيل دخول المشرف' : 'Admin Sign In'}
            </h1>
            <p className="text-[12px] text-[#667085] mt-1">
              {isAr ? 'أدخل بيانات حساب المشرف للمتابعة' : 'Enter your admin credentials to continue'}
            </p>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-[13px] font-semibold text-[#171c25] mb-1.5">
                {isAr ? 'البريد الإلكتروني' : 'Email'}
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#536174] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full h-[44px] pl-10 pr-4 text-sm rounded-xl bg-[#f9e18b] border border-[#171c25]/30 text-[#171c25] focus:outline-none focus:border-[#171c25]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[13px] font-semibold text-[#171c25] mb-1.5">
                {isAr ? 'كلمة المرور' : 'Password'}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#536174] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full h-[44px] pl-10 pr-10 text-sm rounded-xl bg-[#f9e18b] border border-[#171c25]/30 text-[#171c25] focus:outline-none focus:border-[#171c25]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#536174] cursor-pointer"
                  aria-label="Toggle password"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-[46px] mt-2 rounded-full bg-[#171c25] hover:bg-black disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {loading ? (isAr ? 'جاري تسجيل الدخول...' : 'Signing in...') : isAr ? 'دخول' : 'Log In'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
