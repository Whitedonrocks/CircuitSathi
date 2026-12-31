import { Link } from 'react-router-dom';
import RatingStars from '../common/RatingStars';
import { conditionLabel, formatNpr, listingPlaceholderImg } from '../../utils/format';

export default function ListingCard({ listing }) {
  const comp = listing.componentId || {};
  const imgSrc = listing.photos?.[0]?.url || listingPlaceholderImg(comp.category || 'Part');

  return (
    <Link
      to={`/listings/${listing._id}`}
      className="card bg-base-100 border border-base-300 hover:border-primary transition-colors overflow-hidden h-full flex flex-col"
    >
      <figure className="h-44 bg-base-200 overflow-hidden">
        <img
          src={imgSrc}
          alt={listing.title}
          className="w-full h-full object-cover"
          loading="lazy"
        />
      </figure>
      <div className="card-body p-4 flex-1 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="badge badge-outline badge-xs">{comp.category || 'Component'}</span>
          <RatingStars rating={listing.avgRating} count={listing.reviewCount} />
        </div>

        <h3 className="font-semibold text-sm leading-snug line-clamp-2">{listing.title}</h3>

        <div className="flex flex-wrap gap-1 text-[11px] text-base-content/70">
          <span className="badge badge-ghost badge-xs">{conditionLabel(listing.condition)}</span>
          {comp.specs?.logicVoltage != null && (
            <span className="badge badge-ghost badge-xs">{comp.specs.logicVoltage}V</span>
          )}
          {listing.listingType === 'both' && <span className="badge badge-info badge-xs">Buy / Rent</span>}
          {listing.listingType === 'rent' && <span className="badge badge-secondary badge-xs">Rent Only</span>}
        </div>

        <div className="mt-auto pt-2 border-t border-base-200 flex items-end justify-between gap-2">
          <div>
            {(listing.listingType === 'sale' || listing.listingType === 'both') && (
              <div className="font-bold text-primary text-sm">{formatNpr(listing.salePrice)}</div>
            )}
            {(listing.listingType === 'rent' || listing.listingType === 'both') && (
              <div className="text-xs text-base-content/75">
                {formatNpr(listing.dailyRate)}/day
              </div>
            )}
          </div>
          <span className="text-xs text-base-content/60">
            {listing.availableQuantity} left
          </span>
        </div>
      </div>
    </Link>
  );
}
