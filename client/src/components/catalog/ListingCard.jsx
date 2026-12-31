import { useState } from 'react';
import { Link } from 'react-router-dom';
import RatingStars from '../common/RatingStars';
import ComponentVisual from '../common/ComponentVisual';
import { conditionLabel, formatNpr, getListingImage } from '../../utils/format';

export default function ListingCard({ listing, view = 'grid' }) {
  const comp = listing.componentId || {};
  const specs = comp.specs || {};
  const imgUrl = getListingImage(listing);
  const [imgFailed, setImgFailed] = useState(false);

  const media =
    imgUrl && !imgFailed ? (
      <img
        src={imgUrl}
        alt={listing.title}
        className="w-full h-full object-cover transition-transform duration-200 hover:scale-[1.03]"
        loading="lazy"
        onError={() => setImgFailed(true)}
      />
    ) : (
      <ComponentVisual
        category={comp.category || 'Component'}
        logicVoltage={specs.logicVoltage}
        interfaces={specs.interfaces || []}
      />
    );

  if (view === 'list') {
    return (
      <Link
        to={`/listings/${listing._id}`}
        className="card sm:card-side bg-base-100 border border-base-300 hover:border-primary shadow-sm hover:shadow-md transition-shadow overflow-hidden"
      >
        <figure className="sm:w-48 h-36 sm:h-auto shrink-0 bg-base-200 overflow-hidden">
          {media}
        </figure>
        <div className="card-body p-4 flex flex-col justify-between gap-2 min-w-0">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="badge badge-outline badge-xs">{comp.category || 'Component'}</span>
                <span className="badge badge-ghost badge-xs">{conditionLabel(listing.condition)}</span>
                {listing.listingType === 'both' && <span className="badge badge-info badge-xs">Buy / Rent</span>}
                {listing.listingType === 'rent' && <span className="badge badge-secondary badge-xs">Rent Only</span>}
              </div>
              <RatingStars rating={listing.avgRating} count={listing.reviewCount} />
            </div>
            <h3 className="font-semibold text-base line-clamp-1">{listing.title}</h3>
            <p className="text-xs text-base-content/70 line-clamp-2 text-pretty">{listing.description}</p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-base-200">
            <div className="flex items-baseline gap-3 tabular-nums">
              {(listing.listingType === 'sale' || listing.listingType === 'both') && (
                <span className="font-bold text-primary text-base">{formatNpr(listing.salePrice)}</span>
              )}
              {(listing.listingType === 'rent' || listing.listingType === 'both') && (
                <span className="text-xs text-base-content/75">
                  {formatNpr(listing.dailyRate)}/day
                </span>
              )}
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs text-base-content/70 tabular-nums">
              <span className="size-2 rounded-full bg-success" aria-hidden="true" />
              {listing.availableQuantity} in stock
            </span>
          </div>
        </div>
      </Link>
    );
  }

  return (
    <Link
      to={`/listings/${listing._id}`}
      className="card bg-base-100 border border-base-300 hover:border-primary shadow-sm hover:shadow-md transition-shadow overflow-hidden h-full flex flex-col"
    >
      <figure className="h-44 bg-base-200 overflow-hidden shrink-0">
        {media}
      </figure>
      <div className="card-body p-4 flex-1 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="badge badge-outline badge-xs truncate max-w-[140px]">
            {comp.category || 'Component'}
          </span>
          <RatingStars rating={listing.avgRating} count={listing.reviewCount} />
        </div>

        <h3 className="font-semibold text-sm leading-snug line-clamp-2 text-balance">{listing.title}</h3>

        <div className="flex flex-wrap gap-1 text-[11px]">
          <span className="badge badge-ghost badge-xs">{conditionLabel(listing.condition)}</span>
          {listing.listingType === 'both' && <span className="badge badge-info badge-xs">Buy / Rent</span>}
          {listing.listingType === 'rent' && <span className="badge badge-secondary badge-xs">Rent Only</span>}
        </div>

        <div className="mt-auto pt-2.5 border-t border-base-200 flex items-end justify-between gap-2">
          <div className="tabular-nums">
            {(listing.listingType === 'sale' || listing.listingType === 'both') && (
              <div className="font-bold text-primary text-sm">{formatNpr(listing.salePrice)}</div>
            )}
            {(listing.listingType === 'rent' || listing.listingType === 'both') && (
              <div className="text-xs text-base-content/75">
                {formatNpr(listing.dailyRate)}/day
              </div>
            )}
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs text-base-content/65 tabular-nums">
            <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
            {listing.availableQuantity} left
          </span>
        </div>
      </div>
    </Link>
  );
}
