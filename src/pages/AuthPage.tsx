import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, KeyRound, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { IndiaPlaceInput } from '../components/IndiaPlaceInput';

const DEMO_ACCOUNTS = [
  {
    role: 'Tourist',
    email: 'ananya.rao@example.com',
    pass: 'Demo@1234',
    note: 'Has completed stays ready to review & active bookings across India',
  },
  {
    role: 'Business Owner (South)',
    email: 'vikram.estate@example.com',
    pass: 'Demo@1234',
    note: 'Coorg & Chikkamagaluru Coffee Estate Homestays',
  },
  {
    role: 'Business Owner (Pan-India)',
    email: 'meera.jaipur@example.com',
    pass: 'Demo@1234',
    note: 'Jaipur Heritage Havelis, Udaipur, Varanasi & Leh listings',
  },
  {
    role: 'Tour Guide (Pan-India)',
    email: 'arjun.kerala@example.com',
    pass: 'Demo@1234',
    note: 'Verified local guides across Munnar, Goa, Manali & Rishikesh',
  },
  {
    role: 'Tour Guide (Heritage)',
    email: 'raghav.hampi@example.com',
    pass: 'Demo@1234',
    note: 'Verified ASI Hampi & Badami heritage guide',
  },
  {
    role: 'Administrator',
    email: 'admin@smarttourism.in',
    pass: 'Admin@1234',
    note: 'Full pan-India platform verification, analytics & moderation',
  },
];

export function AuthPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { login, register } = useAuth();

  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>(
    searchParams.get('tab') === 'register' ? 'register' : 'login'
  );
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Sync URL ?tab=register|login|forgot
  useEffect(() => {
    const t = searchParams.get('tab');
    if (t === 'register' || t === 'forgot' || t === 'login') {
      setMode(t);
    }
  }, [searchParams]);

  // Login
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Register
  const [regRole, setRegRole] = useState<'tourist' | 'business' | 'guide'>('tourist');
  const [fullName, setFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [touristCity, setTouristCity] = useState('');

  // Business/Guide extra fields
  const [businessName, setBusinessName] = useState('');
  const [businessCategory, setBusinessCategory] = useState('Homestay');
  const [location, setLocation] = useState('');
  const [businessAddress, setBusinessAddress] = useState('');
  const [licenseDocRef, setLicenseDocRef] = useState('');
  const [description, setDescription] = useState('');
  const [languages, setLanguages] = useState('English, Hindi, Local Language');
  const [yearsExperience, setYearsExperience] = useState(3);
  const [expertise, setExpertise] = useState('Heritage Architecture & Cultural Trails');
  const [tourPrice, setTourPrice] = useState(2000);

  // Forgot password
  const [forgotEmail, setForgotEmail] = useState('');

  const routeAfterAuth = (role: string) => {
    if (role === 'admin') navigate('/admin');
    else if (role === 'business' || role === 'guide') navigate('/business');
    else navigate('/dashboard');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(email, password);
      routeAfterAuth(user.role);
    } catch (err: unknown) {
      setError((err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Login failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (regPassword !== confirmPassword) {
      setError('Password and Confirm Password do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const user = await register({
        fullName,
        email: regEmail,
        phone,
        password: regPassword,
        role: regRole,
        avatarUrl,
        city: touristCity.trim() || undefined,
        businessName,
        businessCategory,
        businessAddress,
        location,
        description,
        licenseDocRef,
        languages: languages.split(',').map((s) => s.trim()).filter(Boolean),
        yearsExperience,
        expertise,
        tourPrice,
      });
      routeAfterAuth(user.role);
    } catch (err: unknown) {
      setError((err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');
    setSubmitting(true);
    try {
      const { data } = await api.post('/auth/forgot-password', { email: forgotEmail });
      setInfoMsg(data.message);
    } catch {
      setError('Could not process reset request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
      {/* Left: Auth Card */}
      <div className="lg:col-span-7 bg-white border border-stone-200 rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-2 border-b border-stone-200 pb-4 overflow-x-auto" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              mode === 'login' ? 'bg-[#134E3A] text-white' : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              mode === 'register' ? 'bg-[#134E3A] text-white' : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            Create Account
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'forgot'}
            onClick={() => {
              setMode('forgot');
              setError('');
            }}
            className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              mode === 'forgot' ? 'bg-[#134E3A] text-white' : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            Reset Password
          </button>
        </div>

        {mode === 'login' && (
          <form onSubmit={handleLogin} className="space-y-4">
            <h1 className="font-editorial text-2xl font-semibold text-stone-900">Sign in to your account</h1>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#134E3A]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#134E3A]"
              />
            </div>

            {error && <p className="text-xs font-medium text-red-700">{error}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 bg-[#134E3A] hover:bg-[#0F3D2E] text-white text-sm font-semibold rounded-lg transition-colors"
            >
              {submitting ? 'Signing In…' : 'Sign In'}
            </button>
          </form>
        )}

        {mode === 'register' && (
          <form onSubmit={handleRegister} className="space-y-4">
            <h1 className="font-editorial text-2xl font-semibold text-stone-900">Join Smart Local Tourism</h1>

            <div>
              <p className="text-xs font-semibold text-stone-700 mb-2">Account Type</p>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'tourist', label: 'Tourist' },
                  { id: 'business', label: 'Business Owner' },
                  { id: 'guide', label: 'Tour Guide' },
                ].map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setRegRole(r.id as 'tourist' | 'business' | 'guide')}
                    className={`py-2.5 px-3 text-xs font-semibold rounded-lg border transition-colors ${
                      regRole === r.id
                        ? 'border-[#134E3A] bg-[#F1F7F4] text-[#134E3A]'
                        : 'border-stone-200 text-stone-700 hover:bg-stone-50'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Phone Number</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98450 00000"
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Profile Picture URL (optional)</label>
                <input
                  type="text"
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                  placeholder="/src/assets/images/..."
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Confirm Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                />
              </div>
            </div>

            {regRole === 'tourist' && (
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Your Location / Home City (Anywhere in India)
                </label>
                <IndiaPlaceInput
                  value={touristCity}
                  onChange={setTouristCity}
                  placeholder="Enter your city or town (e.g. Jaipur, Delhi, Mumbai, Bengaluru…)"
                />
              </div>
            )}

            {regRole === 'business' && (
              <div className="pt-3 border-t border-stone-200 space-y-3">
                <p className="text-xs font-semibold text-[#134E3A]">Local Business Verification Details</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="Business / Homestay Name"
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                  />
                  <select
                    value={businessCategory}
                    onChange={(e) => setBusinessCategory(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
                  >
                    <option value="Homestay">Homestay</option>
                    <option value="Cultural Experience">Cultural Experience</option>
                    <option value="Local Restaurant">Local Restaurant</option>
                    <option value="Travel Agency">Travel Agency</option>
                  </select>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <IndiaPlaceInput
                    value={location}
                    onChange={setLocation}
                    required
                    placeholder="City / Destination (e.g. Jaipur, Munnar…)"
                  />
                  <input
                    type="text"
                    required
                    value={licenseDocRef}
                    onChange={(e) => setLicenseDocRef(e.target.value)}
                    placeholder="Tourism License / GST / ID Ref"
                    className="w-full px-3 py-2.5 text-sm border border-stone-300 rounded-lg"
                  />
                </div>
                <input
                  type="text"
                  required
                  value={businessAddress}
                  onChange={(e) => setBusinessAddress(e.target.value)}
                  placeholder="Full Street Address"
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                />
                <textarea
                  rows={2}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe your hospitality, cultural craft, or local service…"
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                />
              </div>
            )}

            {regRole === 'guide' && (
              <div className="pt-3 border-t border-stone-200 space-y-3">
                <p className="text-xs font-semibold text-[#134E3A]">Tour Guide Credentials</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <IndiaPlaceInput
                    value={location}
                    onChange={setLocation}
                    required
                    placeholder="Operating Location (e.g. Varanasi, Hampi…)"
                  />
                  <input
                    type="text"
                    required
                    value={languages}
                    onChange={(e) => setLanguages(e.target.value)}
                    placeholder="Languages (English, Hindi, Local)"
                    className="w-full px-3 py-2.5 text-sm border border-stone-300 rounded-lg"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="number"
                    min={1}
                    value={yearsExperience}
                    onChange={(e) => setYearsExperience(Number(e.target.value))}
                    placeholder="Years of Experience"
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg tabular-nums"
                  />
                  <input
                    type="number"
                    min={500}
                    value={tourPrice}
                    onChange={(e) => setTourPrice(Number(e.target.value))}
                    placeholder="Daily Tour Fee (INR)"
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg tabular-nums"
                  />
                </div>
                <input
                  type="text"
                  required
                  value={expertise}
                  onChange={(e) => setExpertise(e.target.value)}
                  placeholder="Areas of expertise"
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                />
                <textarea
                  rows={2}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short guide bio & storytelling focus…"
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                />
              </div>
            )}

            {error && <p className="text-xs font-medium text-red-700">{error}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 bg-[#134E3A] hover:bg-[#0F3D2E] text-white text-sm font-semibold rounded-lg transition-colors"
            >
              {submitting ? 'Creating Account…' : 'Create Account'}
            </button>
          </form>
        )}

        {mode === 'forgot' && (
          <form onSubmit={handleForgot} className="space-y-4">
            <h1 className="font-editorial text-2xl font-semibold text-stone-900">Forgot Password</h1>
            <p className="text-sm text-stone-600">
              Enter your registered email address to receive password recovery instructions.
            </p>
            <input
              type="email"
              required
              value={forgotEmail}
              onChange={(e) => setForgotEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg"
            />
            {infoMsg && (
              <p className="text-xs text-[#134E3A] bg-emerald-50 border border-emerald-200 rounded-lg p-3 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                {infoMsg}
              </p>
            )}
            {error && <p className="text-xs text-red-700">{error}</p>}
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 bg-[#134E3A] hover:bg-[#0F3D2E] text-white text-sm font-semibold rounded-lg"
            >
              Send Reset Instructions
            </button>
          </form>
        )}
      </div>

      {/* Right: Demonstration Accounts */}
      <aside className="lg:col-span-5 bg-[#F3F6F4] border border-stone-200 rounded-2xl p-6 space-y-5">
        <div className="flex items-center gap-2 text-[#134E3A]">
          <ShieldCheck className="w-5 h-5" />
          <h2 className="text-base font-semibold text-stone-900">Demonstration Accounts</h2>
        </div>
        <p className="text-xs text-stone-600 leading-relaxed">
          Click any role below to populate the sign-in form and test end-to-end Tourist, Business Owner, Tour Guide, or
          Administrator workflows across India.
        </p>

        <div className="space-y-2.5">
          {DEMO_ACCOUNTS.map((acc) => (
            <button
              key={acc.email}
              type="button"
              onClick={() => {
                setMode('login');
                setEmail(acc.email);
                setPassword(acc.pass);
                setError('');
              }}
              className="w-full text-left bg-white border border-stone-200 hover:border-[#134E3A] rounded-xl p-3.5 transition-colors space-y-1"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#134E3A]">{acc.role}</span>
                <span className="inline-flex items-center gap-1 text-xs font-mono text-stone-500">
                  <KeyRound className="w-3 h-3" />
                  Fill credentials
                </span>
              </div>
              <p className="text-xs font-mono text-stone-800">{acc.email}</p>
              <p className="text-xs text-stone-500">{acc.note}</p>
            </button>
          ))}
        </div>
      </aside>
    </div>
  );
}
