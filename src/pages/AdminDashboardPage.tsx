import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Crosshair, LogOut, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import type { Destination, Listing, Review } from '../types';
import { IndiaPlaceInput } from '../components/IndiaPlaceInput';
import { useRealtimeEvents } from '../hooks/useRealtimeEvents';
import { INDIA_STATES_AND_UTS } from '../data/indiaStatesAndUTs';

type VerifyFilter = 'all' | 'pending' | 'approved' | 'rejected';

export function AdminDashboardPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [tab, setTab] = useState<'verifications' | 'users' | 'destinations' | 'moderation' | 'analytics'>('verifications');
  const [verifyFilter, setVerifyFilter] = useState<VerifyFilter>('all');
  const [verifySearch, setVerifySearch] = useState('');

  const [dashboard, setDashboard] = useState<{
    stats: Record<string, number>;
    analytics: {
      monthlyBookings: Array<{ month: string; bookingsCount: number; revenue: number }>;
      popularDestinations: Array<{ name: string; bookingsCount: number; revenue: number }>;
      topListings: Array<{
        id: number;
        title: string;
        listing_type: string;
        location: string;
        rating_avg: number;
        bookingsCount: number;
        revenue: number;
      }>;
    };
    reviews: Review[];
    listings: Listing[];
  } | null>(null);
  const [users, setUsers] = useState<Array<Record<string, unknown>>>([]);
  const [verifications, setVerifications] = useState<{
    businesses: Array<Record<string, unknown>>;
    guides: Array<Record<string, unknown>>;
  }>({ businesses: [], guides: [] });
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [complaints, setComplaints] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionMsg, setActionMsg] = useState('');

  // Add destination state
  const [destName, setDestName] = useState('');
  const [destRegion, setDestRegion] = useState('');
  const [destDistrict, setDestDistrict] = useState('');
  const [destTagline, setDestTagline] = useState('');
  const [destSeason, setDestSeason] = useState('October – March');
  const [destLat, setDestLat] = useState('');
  const [destLng, setDestLng] = useState('');
  const [destDesc, setDestDesc] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const results = await Promise.allSettled([
        api.get('/admin/dashboard'),
        api.get('/admin/users'),
        api.get('/admin/businesses'),
        api.get('/destinations'),
        api.get('/complaints'),
      ]);
      const [dRes, uRes, bRes, destRes, cRes] = results;
      let failures = 0;

      if (dRes.status === 'fulfilled') setDashboard(dRes.value.data);
      else failures += 1;

      if (uRes.status === 'fulfilled') setUsers(uRes.value.data || []);
      else failures += 1;

      if (bRes.status === 'fulfilled') setVerifications(bRes.value.data || { businesses: [], guides: [] });
      else failures += 1;

      if (destRes.status === 'fulfilled') setDestinations(destRes.value.data || []);
      else failures += 1;

      if (cRes.status === 'fulfilled') setComplaints(cRes.value.data || []);
      else failures += 1;

      if (failures > 0) {
        setLoadError('Some admin modules could not refresh cleanly. Click Retry to sync.');
      }
    } catch {
      setLoadError('Unable to reach administration endpoints.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user || user.role !== 'admin') {
      navigate('/auth');
      return;
    }
    loadAll();
  }, [user, navigate, loadAll]);

  useRealtimeEvents(
    ['verification_changed', 'listing_changed', 'destination_changed', 'booking_changed', 'review_changed'],
    () => {
      loadAll();
    }
  );

  const handleVerify = async (id: number, applicantType: 'business' | 'guide', status: 'approved' | 'rejected') => {
    await api.patch(`/admin/businesses/${id}/verification`, { status, applicantType });
    setActionMsg(`Application ${status}.`);
    await loadAll();
  };

  const handleToggleUser = async (id: number, currentActive: boolean) => {
    await api.patch(`/admin/users/${id}/status`, { isActive: !currentActive });
    await loadAll();
  };

  const handleUseDestGps = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      setDestLat(pos.coords.latitude.toFixed(5));
      setDestLng(pos.coords.longitude.toFixed(5));
    });
  };

  const handleCreateDestination = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionMsg('');
    await api.post('/destinations', {
      name: destName,
      region: destRegion,
      district: destDistrict,
      tagline: destTagline || undefined,
      bestSeason: destSeason || undefined,
      lat: destLat ? Number(destLat) : undefined,
      lng: destLng ? Number(destLng) : undefined,
      description: destDesc,
    });
    setActionMsg(`Destination “${destName}” published across the portal.`);
    setDestName('');
    setDestRegion('');
    setDestDistrict('');
    setDestTagline('');
    setDestLat('');
    setDestLng('');
    setDestDesc('');
    await loadAll();
  };

  const handleDeleteDestination = async (id: number) => {
    await api.delete(`/destinations/${id}`);
    await loadAll();
  };

  const handleDeleteReview = async (id: number) => {
    await api.delete(`/admin/reviews/${id}`);
    await loadAll();
  };

  const handleDeleteListing = async (id: number) => {
    await api.delete(`/listings/${id}`);
    await loadAll();
  };

  const handleResolveComplaint = async (id: number) => {
    await api.patch(`/complaints/${id}`, { status: 'resolved', adminNotes: 'Resolved by administrator' });
    await loadAll();
  };

  const allVerifications = [...verifications.businesses, ...verifications.guides].filter((item) => {
    const statusMatch = verifyFilter === 'all' || String(item.verification_status) === verifyFilter;
    const term = verifySearch.trim().toLowerCase();
    const searchMatch =
      !term ||
      String(item.business_name).toLowerCase().includes(term) ||
      String(item.owner_name).toLowerCase().includes(term) ||
      String(item.location).toLowerCase().includes(term);
    return statusMatch && searchMatch;
  });

  const maxDestRevenue = Math.max(
    1,
    ...(dashboard?.analytics.popularDestinations || []).map((d) => Number(d.revenue) || 0)
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-200 pb-6">
        <div>
          <p className="text-xs font-medium text-[#134E3A]">Administrator Console · Pan-India Operations</p>
          <h1 className="font-editorial text-3xl font-semibold text-stone-900 mt-1">
            Portal Governance & Analytics
          </h1>
        </div>
        <button
          type="button"
          onClick={async () => {
            await logout();
            navigate('/');
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-stone-300 text-stone-700 rounded-lg hover:bg-stone-50 self-start whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>

      {/* KPI Grid */}
      {dashboard && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {[
            { label: 'Tourists', val: dashboard.stats.totalTourists },
            { label: 'Businesses', val: dashboard.stats.totalBusinesses },
            { label: 'Guides', val: dashboard.stats.totalGuides },
            { label: 'Destinations', val: dashboard.stats.totalDestinations },
            { label: 'Listings', val: dashboard.stats.totalListings },
            { label: 'Bookings', val: dashboard.stats.totalBookings },
            { label: 'Pending Verify', val: dashboard.stats.pendingVerifications },
            { label: 'Revenue', val: `₹${Number(dashboard.stats.totalRevenue).toLocaleString('en-IN')}` },
          ].map((k) => (
            <div key={k.label} className="bg-white border border-stone-200 rounded-xl p-4">
              <p className="text-xs text-stone-500">{k.label}</p>
              <p className="text-lg font-bold text-stone-900 mt-1 tabular-nums">{k.val}</p>
            </div>
          ))}
        </div>
      )}

      {loadError && (
        <div className="flex flex-wrap items-center justify-between gap-3 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs text-amber-900">
          <span className="inline-flex items-center gap-2 font-medium">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {loadError}
          </span>
          <button
            type="button"
            onClick={loadAll}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-amber-300 rounded-lg font-semibold hover:bg-amber-100"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </button>
        </div>
      )}

      {actionMsg && (
        <div className="bg-[#F1F7F4] border border-emerald-200 rounded-xl px-4 py-3 text-xs font-medium text-[#134E3A]">
          {actionMsg}
        </div>
      )}

      {/* Tabs — Always Mounted & Interactive */}
      <div className="flex items-center gap-2 border-b border-stone-200 pb-3 overflow-x-auto" role="tablist">
        {[
          { id: 'verifications', label: 'Business & Guide Verification' },
          { id: 'users', label: `User Management (${users.length})` },
          { id: 'destinations', label: `Destination Management (${destinations.length})` },
          { id: 'moderation', label: 'Reviews, Listings & Complaints' },
          { id: 'analytics', label: 'Reports & Analytics' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id as typeof tab)}
            className={`px-4 py-2 min-h-[40px] text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              tab === t.id ? 'bg-[#134E3A] text-white' : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading && !dashboard ? (
        <div className="h-48 bg-stone-200/60 rounded-xl animate-pulse" />
      ) : (
        <>
          {tab === 'verifications' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {(
                    [
                      { id: 'all', label: 'All Applications' },
                      { id: 'pending', label: 'Pending' },
                      { id: 'approved', label: 'Approved' },
                      { id: 'rejected', label: 'Rejected' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setVerifyFilter(f.id)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                        verifyFilter === f.id
                          ? 'border-[#134E3A] bg-[#F1F7F4] text-[#134E3A]'
                          : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div className="relative sm:w-72">
                  <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={verifySearch}
                    onChange={(e) => setVerifySearch(e.target.value)}
                    placeholder="Filter by business, owner, or city…"
                    className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm border border-stone-300 rounded-lg bg-white"
                  />
                </div>
              </div>

              {allVerifications.length === 0 ? (
                <div className="bg-white border border-stone-200 rounded-xl p-8 text-center text-sm text-stone-600">
                  No applications match your filter criteria.
                </div>
              ) : (
                allVerifications.map((item) => {
                  const type = item.applicant_type === 'guide' ? 'guide' : 'business';
                  return (
                    <div
                      key={`${type}-${String(item.id)}`}
                      className="bg-white border border-stone-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <p className="text-xs text-stone-500">
                          {type === 'guide' ? 'Tour Guide' : `Business (${String(item.category)})`} · {String(item.location)} ·
                          Status: <strong className="capitalize text-stone-900">{String(item.verification_status)}</strong>
                        </p>
                        <h3 className="text-base font-semibold text-stone-900">{String(item.business_name)}</h3>
                        <p className="text-xs text-stone-600">
                          Applicant: {String(item.owner_name)} ({String(item.email)})
                          {item.license_doc_ref ? ` · License Ref: ${String(item.license_doc_ref)}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleVerify(Number(item.id), type, 'approved')}
                          className="px-3.5 py-2 text-xs font-semibold bg-[#134E3A] text-white rounded-lg hover:bg-[#0F3D2E]"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleVerify(Number(item.id), type, 'rejected')}
                          className="px-3.5 py-2 text-xs font-semibold border border-red-200 text-red-700 rounded-lg hover:bg-red-50"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {tab === 'users' && (
            <div className="bg-white border border-stone-200 rounded-xl overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-stone-50 border-b border-stone-200 text-stone-600">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Name</th>
                    <th className="py-3 px-4 font-semibold">Email</th>
                    <th className="py-3 px-4 font-semibold">Role</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {users.map((u) => (
                    <tr key={String(u.id)}>
                      <td className="py-3 px-4 font-medium text-stone-900">{String(u.full_name)}</td>
                      <td className="py-3 px-4 text-stone-600">{String(u.email)}</td>
                      <td className="py-3 px-4 capitalize">{String(u.role)}</td>
                      <td className="py-3 px-4">{u.is_active ? 'Active' : 'Deactivated'}</td>
                      <td className="py-3 px-4 text-right">
                        {u.role !== 'admin' && (
                          <button
                            type="button"
                            onClick={() => handleToggleUser(Number(u.id), Boolean(u.is_active))}
                            className="px-3 py-1 text-xs font-semibold border border-stone-300 rounded hover:bg-stone-50"
                          >
                            {u.is_active ? 'Deactivate' : 'Activate'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'destinations' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <form
                onSubmit={handleCreateDestination}
                className="lg:col-span-4 bg-white border border-stone-200 rounded-xl p-5 space-y-3 self-start"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-stone-900 flex items-center gap-1.5">
                    <Plus className="w-4 h-4 text-[#134E3A]" />
                    Add India Destination
                  </h2>
                  <button
                    type="button"
                    onClick={handleUseDestGps}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#134E3A] hover:underline"
                  >
                    <Crosshair className="w-3 h-3" />
                    Use GPS
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Destination Name</label>
                  <IndiaPlaceInput
                    value={destName}
                    onChange={setDestName}
                    required
                    placeholder="e.g. Rann of Kutch, Spiti Valley…"
                    onSelectPlace={(p) => {
                      if (p.state) {
                        setDestDistrict(p.state);
                        if (!destRegion) setDestRegion(p.state);
                      }
                      setDestLat(String(p.lat));
                      setDestLng(String(p.lng));
                    }}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    State / Union Territory (28 States & 8 UTs)
                  </label>
                  <select
                    required
                    value={destRegion}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDestRegion(val);
                      const st = INDIA_STATES_AND_UTS.find((s) => s.name === val);
                      if (st) {
                        if (!destDistrict) setDestDistrict(st.capital);
                        if (!destLat) setDestLat(String(st.lat));
                        if (!destLng) setDestLng(String(st.lng));
                      }
                    }}
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
                  >
                    <option value="">Select Indian State or Union Territory…</option>
                    <optgroup label="28 States">
                      {INDIA_STATES_AND_UTS.filter((s) => s.type === 'state').map((s) => (
                        <option key={s.code} value={s.name}>
                          {s.name}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="8 Union Territories">
                      {INDIA_STATES_AND_UTS.filter((s) => s.type === 'ut').map((s) => (
                        <option key={s.code} value={s.name}>
                          {s.name} (UT)
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </div>
                <input
                  type="text"
                  required
                  value={destDistrict}
                  onChange={(e) => setDestDistrict(e.target.value)}
                  placeholder="District (e.g. Jaipur, Kodagu, Leh)"
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                />
                <input
                  type="text"
                  value={destTagline}
                  onChange={(e) => setDestTagline(e.target.value)}
                  placeholder="Tagline (optional)"
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                />
                <input
                  type="text"
                  value={destSeason}
                  onChange={(e) => setDestSeason(e.target.value)}
                  placeholder="Best Season (e.g. Oct – Mar)"
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    step="any"
                    value={destLat}
                    onChange={(e) => setDestLat(e.target.value)}
                    placeholder="Latitude"
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg tabular-nums"
                  />
                  <input
                    type="number"
                    step="any"
                    value={destLng}
                    onChange={(e) => setDestLng(e.target.value)}
                    placeholder="Longitude"
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg tabular-nums"
                  />
                </div>
                <textarea
                  rows={3}
                  required
                  value={destDesc}
                  onChange={(e) => setDestDesc(e.target.value)}
                  placeholder="Destination description…"
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 bg-[#134E3A] text-white text-xs font-semibold rounded-lg hover:bg-[#0F3D2E]"
                >
                  Save Destination
                </button>
              </form>

              <div className="lg:col-span-8 space-y-4">
                <div className="bg-white border border-stone-200 rounded-xl p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-stone-900">
                      National Coverage: 28 States & 8 Union Territories (36 Total)
                    </h3>
                    <span className="text-xs text-stone-600 tabular-nums">
                      {destinations.length} published portal destinations
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {INDIA_STATES_AND_UTS.map((st) => {
                      const hasMatch = destinations.some(
                        (d) =>
                          d.region.toLowerCase().includes(st.name.toLowerCase()) ||
                          d.district.toLowerCase().includes(st.name.toLowerCase())
                      );
                      return (
                        <button
                          key={st.code}
                          type="button"
                          onClick={() => {
                            setDestRegion(st.name);
                            setDestDistrict(st.capital);
                            setDestLat(String(st.lat));
                            setDestLng(String(st.lng));
                          }}
                          title={`Click to prefill ${st.name}`}
                          className={`px-2 py-1 text-[11px] font-medium rounded border transition-colors ${
                            hasMatch
                              ? 'bg-[#F1F7F4] border-[#134E3A]/40 text-[#134E3A]'
                              : 'bg-stone-50 border-stone-200 text-stone-600 hover:border-stone-400'
                          }`}
                        >
                          {st.code}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {destinations.map((d) => (
                  <div
                    key={d.id}
                    className="bg-white border border-stone-200 rounded-xl p-4 flex items-center justify-between gap-4"
                  >
                    <div>
                      <p className="text-xs text-stone-500">
                        {d.district} · {d.region}
                      </p>
                      <h3 className="text-base font-semibold text-stone-900">{d.name}</h3>
                      <p className="text-xs text-stone-600 line-clamp-1">{d.tagline}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteDestination(d.id)}
                      className="p-2 text-red-700 hover:bg-red-50 rounded-lg shrink-0"
                      title="Delete destination"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'moderation' && dashboard && (
            <div className="space-y-8">
              <div className="space-y-3">
                <h2 className="text-lg font-semibold text-stone-900">Support Complaints ({complaints.length})</h2>
                {complaints.length === 0 ? (
                  <p className="text-sm text-stone-500">No support requests submitted.</p>
                ) : (
                  complaints.map((c) => (
                    <div
                      key={String(c.id)}
                      className="bg-white border border-stone-200 rounded-xl p-4 flex items-center justify-between gap-4"
                    >
                      <div>
                        <p className="text-xs text-stone-500">
                          {String(c.user_name)} ({String(c.user_email)}) · Status:{' '}
                          <strong className="capitalize">{String(c.status)}</strong>
                        </p>
                        <p className="text-sm font-semibold text-stone-900">{String(c.subject)}</p>
                        <p className="text-xs text-stone-600">{String(c.description)}</p>
                      </div>
                      {c.status !== 'resolved' && (
                        <button
                          type="button"
                          onClick={() => handleResolveComplaint(Number(c.id))}
                          className="px-3 py-1.5 text-xs font-semibold bg-[#134E3A] text-white rounded-lg shrink-0"
                        >
                          Mark Resolved
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-3">
                <h2 className="text-lg font-semibold text-stone-900">Review Moderation ({dashboard.reviews.length})</h2>
                {dashboard.reviews.map((r) => (
                  <div
                    key={r.id}
                    className="bg-white border border-stone-200 rounded-xl p-4 flex items-center justify-between gap-4"
                  >
                    <div>
                      <p className="text-xs text-stone-500">
                        {r.reviewer_name} on {r.listing_title} · {r.rating} ★
                      </p>
                      <p className="text-sm font-semibold text-stone-900">{r.title}</p>
                      <p className="text-xs text-stone-600">{r.comment}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteReview(r.id)}
                      className="px-3 py-1.5 text-xs font-semibold border border-red-200 text-red-700 rounded-lg shrink-0"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>

              <div className="space-y-3">
                <h2 className="text-lg font-semibold text-stone-900">
                  Active Listings Moderation ({dashboard.listings.length})
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {dashboard.listings.map((l) => (
                    <div
                      key={l.id}
                      className="bg-white border border-stone-200 rounded-xl p-4 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs text-stone-500">
                          {l.location} · {l.listing_type} · Owner: {l.owner_name}
                        </p>
                        <p className="text-sm font-semibold text-stone-900 truncate">{l.title}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteListing(l.id)}
                        className="px-3 py-1.5 text-xs font-semibold border border-red-200 text-red-700 rounded-lg shrink-0"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'analytics' && dashboard && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-3">
                <h2 className="text-base font-semibold text-stone-900">Monthly Bookings & Revenue</h2>
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="border-b border-stone-200 text-stone-500">
                    <tr>
                      <th className="py-2">Month</th>
                      <th className="py-2 text-right">Bookings</th>
                      <th className="py-2 text-right">Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 tabular-nums">
                    {dashboard.analytics.monthlyBookings.map((m) => (
                      <tr key={m.month}>
                        <td className="py-2.5 font-mono">{m.month}</td>
                        <td className="py-2.5 text-right">{m.bookingsCount}</td>
                        <td className="py-2.5 text-right font-semibold">₹{Number(m.revenue).toLocaleString('en-IN')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-4">
                <h2 className="text-base font-semibold text-stone-900">Popular Destinations Performance</h2>
                <div className="space-y-3">
                  {dashboard.analytics.popularDestinations.map((d) => {
                    const pct = Math.max(5, Math.round((Number(d.revenue) / maxDestRevenue) * 100));
                    return (
                      <div key={d.name} className="space-y-1">
                        <div className="flex items-center justify-between text-xs tabular-nums">
                          <span className="font-medium text-stone-800">
                            {d.name} ({d.bookingsCount} bookings)
                          </span>
                          <span className="font-semibold text-stone-900">
                            ₹{Number(d.revenue).toLocaleString('en-IN')}
                          </span>
                        </div>
                        <div className="h-2 bg-stone-100 rounded-full overflow-hidden">
                          <div className="h-full bg-[#134E3A] rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-2 bg-white border border-stone-200 rounded-xl p-5 space-y-3 overflow-x-auto">
                <h2 className="text-base font-semibold text-stone-900">Top Booked Homestays, Guides & Experiences</h2>
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="border-b border-stone-200 text-stone-500">
                    <tr>
                      <th className="py-2">Listing</th>
                      <th className="py-2">Type</th>
                      <th className="py-2">Location</th>
                      <th className="py-2 text-right">Rating</th>
                      <th className="py-2 text-right">Bookings</th>
                      <th className="py-2 text-right">Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 tabular-nums">
                    {dashboard.analytics.topListings.map((l) => (
                      <tr key={l.id}>
                        <td className="py-2.5 font-medium text-stone-900">{l.title}</td>
                        <td className="py-2.5 capitalize">{l.listing_type}</td>
                        <td className="py-2.5">{l.location}</td>
                        <td className="py-2.5 text-right">{Number(l.rating_avg).toFixed(1)} ★</td>
                        <td className="py-2.5 text-right">{l.bookingsCount}</td>
                        <td className="py-2.5 text-right font-semibold">₹{Number(l.revenue).toLocaleString('en-IN')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
