import React, { createContext, useContext, useEffect, useState } from 'react';

export type LanguageCode = 'en' | 'kn' | 'hi' | 'ta' | 'mr';

export const SUPPORTED_LANGUAGES: ReadonlyArray<{
  code: LanguageCode;
  shortLabel: string;
  label: string;
  nativeName: string;
}> = [
  { code: 'en', shortLabel: 'EN', label: 'English (EN)', nativeName: 'English' },
  { code: 'kn', shortLabel: 'KN', label: 'ಕನ್ನಡ (Kannada)', nativeName: 'ಕನ್ನಡ' },
  { code: 'hi', shortLabel: 'HI', label: 'हिन्दी (Hindi)', nativeName: 'हिन्दी' },
  { code: 'ta', shortLabel: 'TA', label: 'தமிழ் (Tamil)', nativeName: 'தமிழ்' },
  { code: 'mr', shortLabel: 'MR', label: 'मराठी (Marathi)', nativeName: 'मराठी' },
];

const TRANSLATIONS: Record<LanguageCode, Record<string, string>> = {
  en: {
    brand: 'Smart Local Tourism',
    navDestinations: 'Destinations',
    navHomestays: 'Homestays',
    navGuides: 'Tour Guides',
    navExperiences: 'Experiences',
    navPlanner: 'Trip Planner',
    signIn: 'Sign In',
    dashboard: 'Dashboard',
    languageLabel: 'Language',
    heroTitle: 'Discover Local Tourism, Experience Authentic Culture.',
    heroSubtitle:
      'Explore heritage towns, Himalayan valleys, and coastal villages across India—stay with local communities and book verified guides in real time.',
    exploreNow: 'Explore Now',
    yourLocation: 'Your Location',
    searchLocation: 'Any city in India or GPS',
    destinationLabel: 'Destination',
    searchDestination: 'Any place in India (Jaipur, Coorg, Leh…)',
    useMyLocation: 'Use GPS',
    checkIn: 'Check-in',
    checkOut: 'Check-out',
    guests: 'Guests',
    featuredDestinations: 'Featured Destinations Across India',
    popularHomestays: 'Popular Community Homestays',
    localTourGuides: 'Local Tour Guides',
    culturalExperiences: 'Cultural Experiences',
    whyChooseUs: 'Why Travel Through Local Communities',
    testimonials: 'Verified Traveller Stories',
    viewDetails: 'View Details',
    bookNow: 'Book Now',
    viewProfile: 'View Profile',
    explore: 'Explore',
  },
  kn: {
    brand: 'Smart Local Tourism',
    navDestinations: 'ತಾಣಗಳು',
    navHomestays: 'ಹೋಂಸ್ಟೇಗಳು',
    navGuides: 'ಮಾರ್ಗದರ್ಶಕರು',
    navExperiences: 'ಸಂಸ್ಕೃತಿ',
    navPlanner: 'ಪ್ರವಾಸ ಯೋಜಕ',
    signIn: 'ಲಾಗಿನ್',
    dashboard: 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್',
    languageLabel: 'ಭಾಷೆ',
    heroTitle: 'ಸ್ಥಳೀಯ ಪ್ರವಾಸೋದ್ಯಮವನ್ನು ಅನ್ವೇಷಿಸಿ, ನೈಜ ಸಂಸ್ಕೃತಿಯನ್ನು ಅನುಭವಿಸಿ.',
    heroSubtitle:
      'ಭಾರತದ ಸುಂದರ ತಾಣಗಳನ್ನು ಅನ್ವೇಷಿಸಿ, ಸ್ಥಳೀಯ ಕುಟುಂಬಗಳೊಂದಿಗೆ ತಂಗಿರಿ ಮತ್ತು ಮರೆಯಲಾಗದ ಸಾಂಸ್ಕೃತಿಕ ಅನುಭವಗಳನ್ನು ಪಡೆಯಿರಿ.',
    exploreNow: 'ಈಗ ಅನ್ವೇಷಿಸಿ',
    yourLocation: 'ನಿಮ್ಮ ಸ್ಥಳ',
    searchLocation: 'ಭಾರತದ ಯಾವುದೇ ನಗರ ಅಥವಾ GPS',
    destinationLabel: 'ಪ್ರವಾಸಿ ತಾಣ',
    searchDestination: 'ಯಾವುದೇ ತಾಣ (ಉದಾ. ಜೈಪುರ, ಕೊಡಗು, ಹಂಪಿ)',
    useMyLocation: 'GPS ಬಳಸಿ',
    checkIn: 'ಚೆಕ್-ಇನ್',
    checkOut: 'ಚೆಕ್-ಔಟ್',
    guests: 'ಅತಿಥಿಗಳು',
    featuredDestinations: 'ಭಾರತದ ಪ್ರಮುಖ ಪ್ರವಾಸಿ ತಾಣಗಳು',
    popularHomestays: 'ಜನಪ್ರಿಯ ಹೋಂಸ್ಟೇಗಳು',
    localTourGuides: 'ಸ್ಥಳೀಯ ಪ್ರವಾಸಿ ಮಾರ್ಗದರ್ಶಕರು',
    culturalExperiences: 'ಸಾಂಸ್ಕೃತಿಕ ಅನುಭವಗಳು',
    whyChooseUs: 'ನಮ್ಮನ್ನು ಏಕೆ ಆರಿಸಬೇಕು',
    testimonials: 'ಪ್ರವಾಸಿಗರ ಅಭಿಪ್ರಾಯಗಳು',
    viewDetails: 'ವಿವರ ನೋಡಿ',
    bookNow: 'ಈಗ ಬುಕ್ ಮಾಡಿ',
    viewProfile: 'ಪ್ರೊಫೈಲ್ ನೋಡಿ',
    explore: 'ಅನ್ವೇಷಿಸಿ',
  },
  hi: {
    brand: 'Smart Local Tourism',
    navDestinations: 'गंतव्य',
    navHomestays: 'होमस्टे',
    navGuides: 'टूर गाइड',
    navExperiences: 'सांस्कृतिक अनुभव',
    navPlanner: 'यात्रा योजनाकार',
    signIn: 'साइन इन',
    dashboard: 'डैशबोर्ड',
    languageLabel: 'भाषा',
    heroTitle: 'स्थानीय पर्यटन खोजें, प्रामाणिक संस्कृति का अनुभव करें।',
    heroSubtitle:
      'पूरे भारत के खूबसूरत गंतव्यों की सैर करें, स्थानीय समुदायों के साथ ठहरें और अविस्मरणीय सांस्कृतिक अनुभव पाएं।',
    exploreNow: 'अभी खोजें',
    yourLocation: 'आपका स्थान',
    searchLocation: 'भारत का कोई भी शहर या GPS',
    destinationLabel: 'गंतव्य',
    searchDestination: 'भारत का कोई भी स्थान (जयपुर, कूर्ग, लेह…)',
    useMyLocation: 'GPS उपयोग करें',
    checkIn: 'चेक-इन',
    checkOut: 'चेक-आउट',
    guests: 'मेहमान',
    featuredDestinations: 'पूरे भारत के प्रमुख पर्यटन स्थल',
    popularHomestays: 'लोकप्रिय होमस्टे',
    localTourGuides: 'स्थानीय टूर गाइड',
    culturalExperiences: 'सांस्कृतिक अनुभव',
    whyChooseUs: 'स्थानीय समुदायों के साथ यात्रा क्यों करें',
    testimonials: 'यात्रियों के अनुभव',
    viewDetails: 'विवरण देखें',
    bookNow: 'अभी बुक करें',
    viewProfile: 'प्रोफ़ाइल देखें',
    explore: 'खोजें',
  },
  ta: {
    brand: 'Smart Local Tourism',
    navDestinations: 'இடங்கள்',
    navHomestays: 'ஹோம்ஸ்டேக்கள்',
    navGuides: 'வழிகாட்டிகள்',
    navExperiences: 'கலாச்சாரம்',
    navPlanner: 'பயணத் திட்டம்',
    signIn: 'உள்நுழை',
    dashboard: 'டாஷ்போர்டு',
    languageLabel: 'மொழி',
    heroTitle: 'உள்ளூர் சுற்றுலாவை ஆராயுங்கள், உண்மையான கலாச்சாரத்தை அனுபவியுங்கள்.',
    heroSubtitle:
      'இந்தியா முழுவதும் உள்ள பாரம்பரிய நகரங்கள், மலைத்தொடர்கள் மற்றும் கடலோர கிராமங்களை சுற்றிப் பார்த்து உள்ளூர் மக்களுடன் தங்குங்கள்.',
    exploreNow: 'இப்போது தேடுங்கள்',
    yourLocation: 'உங்கள் இடம்',
    searchLocation: 'இந்தியாவின் எந்த நகரமும் அல்லது GPS',
    destinationLabel: 'செல்லும் இடம்',
    searchDestination: 'எந்த இடமும் (ஜெய்ப்பூர், கூர்க், லே…)',
    useMyLocation: 'GPS பயன்படுத்து',
    checkIn: 'உள்வருகை',
    checkOut: 'வெளியேறுகை',
    guests: 'விருந்தினர்கள்',
    featuredDestinations: 'இந்தியாவின் சிறப்பு சுற்றுலாத் தலங்கள்',
    popularHomestays: 'பிரபல ஹோம்ஸ்டேக்கள்',
    localTourGuides: 'உள்ளூர் சுற்றுலா வழிகாட்டிகள்',
    culturalExperiences: 'கலாச்சார அனுபவங்கள்',
    whyChooseUs: 'உள்ளூர் சமூகங்களுடன் ஏன் பயணிக்க வேண்டும்',
    testimonials: 'பயணிகளின் அனுபவங்கள்',
    viewDetails: 'விவரம் காண்க',
    bookNow: 'முன்பதிவு செய்க',
    viewProfile: 'சுயவிவரம் காண்க',
    explore: 'ஆராய்க',
  },
  mr: {
    brand: 'Smart Local Tourism',
    navDestinations: 'ठिकाणे',
    navHomestays: 'होमस्टे',
    navGuides: 'मार्गदर्शक',
    navExperiences: 'संस्कृती',
    navPlanner: 'प्रवास नियोजक',
    signIn: 'साइन इन',
    dashboard: 'डॅशबोर्ड',
    languageLabel: 'भाषा',
    heroTitle: 'स्थानिक पर्यटन शोधा, अस्सल संस्कृतीचा अनुभव घ्या.',
    heroSubtitle:
      'भारतभरातील वारसा शहरे, हिमालयीन दऱ्या आणि किनारपट्टीची गावे पहा—स्थानिक कुटुंबांसोबत रहा आणि सत्यापित मार्गदर्शक बुक करा.',
    exploreNow: 'आता शोधा',
    yourLocation: 'तुमचे ठिकाण',
    searchLocation: 'भारतातील कोणतेही शहर किंवा GPS',
    destinationLabel: 'गंतव्यस्थान',
    searchDestination: 'भारतातील कोणतेही ठिकाण (जयपूर, कूर्ग, लेह…)',
    useMyLocation: 'GPS वापरा',
    checkIn: 'चेक-इन',
    checkOut: 'चेक-आउट',
    guests: 'पाहुणे',
    featuredDestinations: 'भारतभरातील प्रमुख पर्यटन स्थळे',
    popularHomestays: 'लोकप्रिय होमस्टे',
    localTourGuides: 'स्थानिक टूर गाईड',
    culturalExperiences: 'सांस्कृतिक अनुभव',
    whyChooseUs: 'स्थानिक समुदायांसोबत प्रवास का करावा',
    testimonials: 'प्रवाशांचे अनुभव',
    viewDetails: 'तपशील पहा',
    bookNow: 'आता बुक करा',
    viewProfile: 'प्रोफाइल पहा',
    explore: 'पहा',
  },
};

interface I18nContextValue {
  lang: LanguageCode;
  setLang: (lang: LanguageCode) => void;
  t: (key: string) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

const isSupportedLang = (value: string | null): value is LanguageCode =>
  value === 'en' || value === 'kn' || value === 'hi' || value === 'ta' || value === 'mr';

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<LanguageCode>(() => {
    const saved = typeof window !== 'undefined' ? localStorage.getItem('slt_lang') : null;
    return isSupportedLang(saved) ? saved : 'en';
  });

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  const setLang = (next: LanguageCode) => {
    setLangState(next);
    if (typeof window !== 'undefined') {
      localStorage.setItem('slt_lang', next);
    }
  };

  const t = (key: string) => TRANSLATIONS[lang][key] || TRANSLATIONS.en[key] || key;

  return <I18nContext.Provider value={{ lang, setLang, t }}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}
