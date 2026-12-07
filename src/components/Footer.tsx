import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Contrast, Globe, Mail, MapPin, Phone } from 'lucide-react';
import { SUPPORTED_LANGUAGES, useI18n, type LanguageCode } from '../context/I18nContext';
import { useAuth } from '../context/AuthContext';

export function Footer() {
  const { lang, setLang } = useI18n();
  const { user, logout } = useAuth();
  const [highContrast, setHighContrast] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      localStorage.getItem('slt_high_contrast') === 'true' ||
      document.documentElement.classList.contains('high-contrast')
    );
  });

  useEffect(() => {
    document.documentElement.classList.toggle('high-contrast', highContrast);
    localStorage.setItem('slt_high_contrast', String(highContrast));
  }, [highContrast]);

  return (
    <footer className="bg-[#0F241D] text-stone-200 border-t border-stone-800 mt-16 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          {/* Brand & About */}
          <div className="space-y-4">
            <h3 className="font-editorial text-xl font-semibold text-white">Smart Local Tourism</h3>
            <p className="text-sm leading-relaxed text-stone-300">
              Connecting mindful travellers with verified homestays, heritage storytellers, artisan workshops, and
              community-owned hospitality across all regions of India.
            </p>
            <div className="flex items-center gap-2 pt-1">
              <Globe className="w-4 h-4 text-emerald-300 shrink-0" />
              <label htmlFor="footer-lang" className="sr-only">
                Language
              </label>
              <select
                id="footer-lang"
                value={lang}
                onChange={(e) => setLang(e.target.value as LanguageCode)}
                className="bg-[#163329] border border-stone-700 text-stone-100 text-xs rounded-md px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-emerald-400"
              >
                {SUPPORTED_LANGUAGES.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="text-sm font-semibold text-white mb-4">Explore Portal</h4>
            <ul className="space-y-2.5 text-sm text-stone-300">
              <li>
                <Link to="/explore?type=destination" className="hover:text-white transition-colors">
                  India Destinations
                </Link>
              </li>
              <li>
                <Link to="/explore?type=homestay" className="hover:text-white transition-colors">
                  Verified Homestays
                </Link>
              </li>
              <li>
                <Link to="/explore?type=guide" className="hover:text-white transition-colors">
                  Local Tour Guides
                </Link>
              </li>
              <li>
                <Link to="/explore?type=cultural" className="hover:text-white transition-colors">
                  Cultural Experiences
                </Link>
              </li>
              <li>
                <Link to="/explore?type=live" className="hover:text-white transition-colors">
                  Live Landmarks Explorer
                </Link>
              </li>
              <li>
                <Link to="/states" className="hover:text-white transition-colors">
                  28 States & 8 UTs Directory
                </Link>
              </li>
              <li>
                <Link to="/planner" className="hover:text-white transition-colors">
                  AI Travel Planner
                </Link>
              </li>
              <li>
                <Link to="/heritage-3d" className="hover:text-white transition-colors">
                  3D Heritage Explorer
                </Link>
              </li>
            </ul>
          </div>

          {/* Company & Legal */}
          <div>
            <h4 className="text-sm font-semibold text-white mb-4">Platform & Partners</h4>
            <ul className="space-y-2.5 text-sm text-stone-300">
              <li>
                <Link to="/about" className="hover:text-white transition-colors">
                  About Us
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-white transition-colors">
                  Contact Concierge
                </Link>
              </li>
              <li>
                <Link to="/auth?tab=register" className="hover:text-white transition-colors">
                  Partner With Us (Business / Guide)
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="hover:text-white transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/terms" className="hover:text-white transition-colors">
                  Terms & Conditions
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact */}
          <div className="space-y-3 text-sm text-stone-300">
            <h4 className="text-sm font-semibold text-white mb-4">All-India Support Desk</h4>
            <p className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-emerald-300 mt-0.5 shrink-0" />
              <span>42 Heritage Pavilion, Janpath & MG Road Desk, New Delhi & Bengaluru, India</span>
            </p>
            <p className="flex items-center gap-2.5">
              <Phone className="w-4 h-4 text-emerald-300 shrink-0" />
              <span className="tabular-nums">+91 80 2222 4500</span>
            </p>
            <p className="flex items-center gap-2.5">
              <Mail className="w-4 h-4 text-emerald-300 shrink-0" />
              <span>concierge@smarttourism.in</span>
            </p>
            <div className="pt-2 flex items-center gap-4 text-xs text-stone-400">
              <a href="https://instagram.com" target="_blank" rel="noreferrer" className="hover:text-white">
                Instagram
              </a>
              <a href="https://youtube.com" target="_blank" rel="noreferrer" className="hover:text-white">
                YouTube
              </a>
              <a href="https://x.com" target="_blank" rel="noreferrer" className="hover:text-white">
                X / Twitter
              </a>
            </div>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-stone-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-stone-400">
          <p>© {new Date().getFullYear()} Smart Local Tourism Business Portal. Supporting Local Communities Across India.</p>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setHighContrast((prev) => !prev)}
              aria-pressed={highContrast}
              aria-label="Toggle High Contrast Mode"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-400 ${
                highContrast
                  ? 'bg-white text-black border-white'
                  : 'bg-[#163329] text-stone-100 border-stone-700 hover:border-stone-500 hover:text-white'
              }`}
            >
              <Contrast className="w-3.5 h-3.5 shrink-0" />
              <span>High Contrast Mode: {highContrast ? 'On' : 'Off'}</span>
            </button>

            {user ? (
              <button type="button" onClick={() => logout()} className="hover:text-white underline">
                Sign out ({user.fullName})
              </button>
            ) : (
              <Link to="/auth" className="hover:text-white underline">
                Portal Sign In
              </Link>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
