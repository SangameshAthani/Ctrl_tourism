import { Link } from 'react-router-dom';
import { Star } from 'lucide-react';
import type { Listing } from '../types';
import { ResilientImage } from './ResilientImage';
import { useI18n } from '../context/I18nContext';

export function ListingCard({ listing }: { listing: Listing }) {
  const { t } = useI18n();
  const primaryImage = listing.images?.[0];

  return (
    <article className="group bg-white border border-stone-200 rounded-xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <Link to={`/listings/${listing.id}`} className="block aspect-[4/3] bg-stone-100 overflow-hidden relative">
        <ResilientImage
          src={primaryImage}
          alt={listing.title}
          fallbackLabel={listing.title}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </Link>

      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-2">
          {/* Unboxed clean metadata with typographic separator */}
          <div className="flex items-center justify-between gap-2 text-xs text-stone-500">
            <span className="truncate">
              {listing.location} <span aria-hidden="true">·</span> {listing.category_label}
              {listing.distance_km !== undefined ? (
                <>
                  {' '}
                  <span aria-hidden="true">·</span>{' '}
                  <span className="tabular-nums text-[#134E3A] font-medium">{listing.distance_km.toFixed(1)} km</span>
                </>
              ) : null}
            </span>
            <span className="inline-flex items-center gap-1 font-semibold text-stone-800 tabular-nums shrink-0">
              <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
              {Number(listing.rating_avg || 4.8).toFixed(1)}
            </span>
          </div>

          <Link to={`/listings/${listing.id}`} className="block">
            <h3 className="text-base font-semibold text-stone-900 leading-snug group-hover:text-[#134E3A] transition-colors line-clamp-2">
              {listing.title}
            </h3>
          </Link>

          <p className="text-sm text-stone-600 line-clamp-2 leading-relaxed">{listing.subtitle}</p>

          {listing.listing_type === 'guide' && listing.languages?.length > 0 && (
            <p className="text-xs text-stone-500 truncate">
              {listing.languages.join(', ')}
              {listing.experience_years ? ` · ${listing.experience_years} yrs exp` : ''}
            </p>
          )}
          {listing.listing_type !== 'guide' && listing.amenities?.length > 0 && (
            <p className="text-xs text-stone-500 truncate">{listing.amenities.slice(0, 3).join(' · ')}</p>
          )}
        </div>

        <div className="pt-3 border-t border-stone-100 flex items-center justify-between gap-3">
          <div>
            <span className="text-base font-bold text-stone-900 tabular-nums">
              ₹{Number(listing.price_per_unit).toLocaleString('en-IN')}
            </span>
            <span className="text-xs text-stone-500"> / {listing.price_unit}</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              to={`/listings/${listing.id}`}
              className="px-3.5 py-2 text-xs font-semibold text-[#134E3A] bg-[#F1F7F4] rounded-lg hover:bg-[#E1EFE8] transition-colors whitespace-nowrap"
            >
              {listing.listing_type === 'guide' ? t('viewProfile') : t('viewDetails')}
            </Link>
            <Link
              to={`/listings/${listing.id}?book=1`}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-[#134E3A] rounded-lg hover:bg-[#0F3D2E] transition-colors whitespace-nowrap"
            >
              {t('bookNow')}
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
