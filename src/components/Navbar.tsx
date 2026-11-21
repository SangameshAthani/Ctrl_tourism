import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Check, ChevronDown, Globe, Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { SUPPORTED_LANGUAGES, useI18n, type LanguageCode } from '../context/I18nContext';

export function Navbar() {
  const { user, logout } = useAuth();
  const { lang, setLang, t } = useI18n();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const langMenuRef = useRef<HTMLDivElement>(null);

  const activeLanguage =
    SUPPORTED_LANGUAGES.find((item) => item.code === lang) || SUPPORTED_LANGUAGES[0];

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (langMenuRef.current && !langMenuRef.current.contains(e.target as Node)) {
        setLangOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLangOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const dashboardPath =
    user?.role === 'admin'
      ? '/admin'
      : user?.role === 'business' || user?.role === 'guide'
        ? '/business'
        : '/dashboard';

  const navLinks = [
    { to: '/explore?type=destination', label: t('navDestinations'), match: 'destination' },
    { to: '/explore?type=homestay', label: t('navHomestays'), match: 'homestay' },
    { to: '/explore?type=guide', label: t('navGuides'), match: 'guide' },
    { to: '/explore?type=cultural', label: t('navExperiences'), match: 'cultural' },
    { to: '/planner', label: t('navPlanner'), match: '/planner' },
  ];

  const isLinkActive = (item: { to: string; match: string }) => {
    if (item.match.startsWith('/')) return location.pathname === item.match;
    return location.pathname === '/explore' && location.search.includes(item.match);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FAFBF9]/95 backdrop-blur border-b border-stone-200/80 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 lg:gap-8">
        {/* Zone 1: Single-line brand wordmark */}
        <Link
          to="/"
          className="font-editorial text-lg sm:text-xl font-semibold tracking-tight text-[#134E3A] whitespace-nowrap shrink-0"
        >
          {t('brand')}
        </Link>

        {/* Zone 2: 5 concise single-line text nav links */}
        <nav
          className="hidden lg:flex items-center gap-6 text-sm font-medium text-stone-600"
          aria-label="Primary navigation"
        >
          {navLinks.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                isLinkActive(item)
                  ? 'border-[#134E3A] text-[#111827] font-semibold'
                  : 'border-transparent hover:text-[#111827] hover:border-stone-300'
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Zone 3: Language dropdown + Primary CTA + mobile menu toggle */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          <div ref={langMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setLangOpen((prev) => !prev)}
              aria-haspopup="listbox"
              aria-expanded={langOpen}
              aria-label={`Select language (current: ${activeLanguage.label})`}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-semibold text-stone-700 bg-white border border-stone-200 rounded-lg hover:border-stone-300 hover:text-stone-900 transition-colors whitespace-nowrap shrink-0"
            >
              <Globe className="w-3.5 h-3.5 text-[#134E3A] shrink-0" />
              <span className="hidden sm:inline">{activeLanguage.nativeName}</span>
              <span className="sm:hidden">{activeLanguage.shortLabel}</span>
              <ChevronDown className={`w-3.5 h-3.5 text-stone-400 transition-transform ${langOpen ? 'rotate-180' : ''}`} />
            </button>

            {langOpen && (
              <ul
                role="listbox"
                aria-label="Language options"
                className="absolute right-0 mt-2 w-48 bg-white border border-stone-200 rounded-xl shadow-lg py-1.5 z-50"
              >
                {SUPPORTED_LANGUAGES.map((item) => {
                  const selected = item.code === lang;
                  return (
                    <li key={item.code} role="option" aria-selected={selected}>
                      <button
                        type="button"
                        onClick={() => {
                          setLang(item.code as LanguageCode);
                          setLangOpen(false);
                        }}
                        className={`w-full px-3.5 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors ${
                          selected
                            ? 'bg-[#F1F7F4] text-[#134E3A] font-semibold'
                            : 'text-stone-700 hover:bg-stone-50 hover:text-stone-900'
                        }`}
                      >
                        <span>{item.label}</span>
                        {selected && <Check className="w-3.5 h-3.5 text-[#134E3A] shrink-0" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {user ? (
            <Link
              to={dashboardPath}
              className="inline-flex items-center justify-center px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#134E3A] rounded-lg hover:bg-[#0F3D2E] transition-colors whitespace-nowrap shrink-0"
            >
              {t('dashboard')}
            </Link>
          ) : (
            <Link
              to="/auth"
              className="inline-flex items-center justify-center px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#134E3A] rounded-lg hover:bg-[#0F3D2E] transition-colors whitespace-nowrap shrink-0"
            >
              {t('signIn')}
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle navigation menu"
            className="lg:hidden p-2 rounded-lg text-stone-700 hover:bg-stone-100 min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="lg:hidden border-t border-stone-200 bg-[#FAFBF9] px-4 py-4 space-y-2">
          <Link
            to="/"
            onClick={() => setMobileOpen(false)}
            className="block py-2.5 text-sm font-medium text-stone-800 hover:text-[#134E3A]"
          >
            Home
          </Link>
          {navLinks.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className="block py-2.5 text-sm font-medium text-stone-800 hover:text-[#134E3A]"
            >
              {item.label}
            </Link>
          ))}
          <Link
            to="/about"
            onClick={() => setMobileOpen(false)}
            className="block py-2.5 text-sm font-medium text-stone-600 hover:text-[#134E3A]"
          >
            About Us
          </Link>
          <Link
            to="/contact"
            onClick={() => setMobileOpen(false)}
            className="block py-2.5 text-sm font-medium text-stone-600 hover:text-[#134E3A]"
          >
            Contact
          </Link>

          <div className="pt-2 border-t border-stone-200 flex items-center justify-between gap-3">
            <label htmlFor="mobile-nav-lang" className="text-xs font-semibold text-stone-600 flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-[#134E3A]" />
              {t('languageLabel')}
            </label>
            <select
              id="mobile-nav-lang"
              value={lang}
              onChange={(e) => setLang(e.target.value as LanguageCode)}
              className="px-2.5 py-1.5 text-xs font-medium bg-white border border-stone-300 rounded-lg text-stone-800"
            >
              {SUPPORTED_LANGUAGES.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          {user && (
            <button
              type="button"
              onClick={async () => {
                await logout();
                setMobileOpen(false);
                navigate('/');
              }}
              className="block w-full text-left py-2.5 text-sm font-medium text-red-700"
            >
              Sign Out
            </button>
          )}
        </div>
      )}
    </header>
  );
}
