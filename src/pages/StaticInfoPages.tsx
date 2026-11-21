import { useState } from 'react';
import { CheckCircle2, Mail, MapPin, Phone } from 'lucide-react';
import { api } from '../services/api';
import { ResilientImage } from '../components/ResilientImage';

export function AboutPage() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="space-y-4">
        <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-stone-900 text-balance">
          Empowering Local Communities Across India Through Authentic Travel
        </h1>
        <p className="text-base text-stone-600 leading-relaxed">
          Smart Local Tourism Business Portal connects mindful travellers directly with family-run heritage havelis in
          Rajasthan, tea & coffee estate homestays in the Western Ghats, Himalayan village hosts, and regional artisan
          cooperatives across all Indian states and union territories.
        </p>
      </div>

      <div className="aspect-[16/9] rounded-2xl overflow-hidden border border-stone-200">
        <ResilientImage
          src="/src/assets/images/dest_jaipur_haveli_1794642622578.jpg"
          alt="Heritage sandstone haveli courtyard and community hospitality in India"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-2">
          <h2 className="text-base font-semibold text-stone-900">Community Livelihoods</h2>
          <p className="text-sm text-stone-600 leading-relaxed">
            Every booking supports independent homestay hosts, regional guides, and craft guilds directly without
            inflated intermediary markups.
          </p>
        </div>
        <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-2">
          <h2 className="text-base font-semibold text-stone-900">Verified Trust</h2>
          <p className="text-sm text-stone-600 leading-relaxed">
            Businesses and tour guides submit registration credentials for administrator verification, and only completed
            bookings can publish verified reviews.
          </p>
        </div>
        <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-2">
          <h2 className="text-base font-semibold text-stone-900">Real-Time Discovery</h2>
          <p className="text-sm text-stone-600 leading-relaxed">
            Combine verified local stays with real-time attraction discovery, live GPS coordinates, and personalized
            itineraries for any town or city across India.
          </p>
        </div>
      </div>
    </div>
  );
}

export function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const { data } = await api.post('/contact', { name, email, subject, message });
      setSent(data.message);
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch {
      setError('Unable to send message right now. Please try again.');
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 lg:grid-cols-12 gap-10">
      <div className="lg:col-span-5 space-y-4">
        <h1 className="font-editorial text-3xl font-semibold text-stone-900">Contact Concierge</h1>
        <p className="text-sm text-stone-600 leading-relaxed">
          Have questions about booking an Indian homestay, verifying a regional tourism business, or customizing a
          multi-city cultural circuit?
        </p>
        <div className="space-y-3 pt-2 text-sm text-stone-700">
          <p className="flex items-start gap-2.5">
            <MapPin className="w-4 h-4 text-[#134E3A] mt-0.5 shrink-0" />
            <span>42 Heritage Pavilion, Janpath & MG Road Desk, New Delhi & Bengaluru, India</span>
          </p>
          <p className="flex items-center gap-2.5">
            <Phone className="w-4 h-4 text-[#134E3A] shrink-0" />
            <span className="tabular-nums">+91 80 2222 4500</span>
          </p>
          <p className="flex items-center gap-2.5">
            <Mail className="w-4 h-4 text-[#134E3A] shrink-0" />
            <span>concierge@smarttourism.in</span>
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="lg:col-span-7 bg-white border border-stone-200 rounded-2xl p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your Name"
            className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#134E3A]"
          />
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email Address"
            className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#134E3A]"
          />
        </div>
        <input
          type="text"
          required
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="Subject"
          className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#134E3A]"
        />
        <textarea
          rows={4}
          required
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="How can we assist you?"
          className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#134E3A]"
        />
        {sent && (
          <p className="text-xs text-[#134E3A] flex items-center gap-1.5 font-medium">
            <CheckCircle2 className="w-4 h-4" />
            {sent}
          </p>
        )}
        {error && <p className="text-xs text-red-700 font-medium">{error}</p>}
        <button type="submit" className="px-6 py-2.5 bg-[#134E3A] hover:bg-[#0F3D2E] text-white text-sm font-semibold rounded-lg transition-colors">
          Send Message
        </button>
      </form>
    </div>
  );
}

export function PrivacyPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-12 space-y-4 text-sm text-stone-700 leading-relaxed">
      <h1 className="font-editorial text-3xl font-semibold text-stone-900">Privacy Policy</h1>
      <p>
        Smart Local Tourism Business Portal collects only essential profile, booking, and payment verification metadata
        required to confirm reservations with verified local hospitality hosts and tour guides across India.
      </p>
      <p>
        Interactive map discovery utilizes Google Maps Platform and real-time OpenStreetMap/Wikipedia geographic lookup
        services. Payment transactions are processed securely in test/production mode with server-side HMAC signature
        verification.
      </p>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-12 space-y-4 text-sm text-stone-700 leading-relaxed">
      <h1 className="font-editorial text-3xl font-semibold text-stone-900">Terms & Conditions</h1>
      <p>
        All bookings are subject to server-side availability checks and host/guide verification policies. Eligible
        cancellations on paid bookings automatically trigger refund tracking on the associated payment record.
      </p>
      <p>
        Interactive mapping features in this portal are subject to the Google Maps Platform Terms of Service and Google
        Maps End User Additional Terms.
      </p>
    </div>
  );
}
