import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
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
        className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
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
        className="group flex flex-col sm:flex-row border border-base-300 bg-base-100 hover:border-primary transition-colors overflow-hidden"
      >
        <div className="sm:w-44 h-40 sm:h-auto shrink-0 bg-base-200 overflow-hidden">
          {media}
        </div>
        <div className="flex-1 p-4 sm:p-5 flex flex-col justify-between gap-3 min-w-0">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-wider text-base-content/60">
              <span>{comp.category || 'Component'}</span>
              <span>{conditionLabel(listing.condition)}</span>
            </div>
            <h3 className="font-display font-medium text-base text-base-content group-hover:text-primary transition-colors line-clamp-1">
              {listing.title}
            </h3>
            <p className="text-xs text-base-content/65 line-clamp-2 text-pretty">{listing.description}</p>
          </div>

          <div className="flex items-end justify-between gap-4 pt-3 border-t border-base-300">
            <div className="flex items-baseline gap-4 font-mono tabular-nums text-sm">
              {(listing.listingType === 'sale' || listing.listingType === 'both') && (
                <span className="font-medium text-base-content">{formatNpr(listing.salePrice)}</span>
              )}
              {(listing.listingType === 'rent' || listing.listingType === 'both') && (
                <span className="text-xs text-base-content/65">{formatNpr(listing.dailyRate)}/day</span>
              )}
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-base-content/75 group-hover:text-primary transition-colors">
              Explore <ArrowUpRight className="size-3.5" />
            </span>
          </div>
        </div>
      </Link>
    );
  }

  /* Editorial Gallery Grid Card (Inhubs. inspired) */
  return (
    <Link to={`/listings/${listing._id}`} className="group block h-full">
      <div className="relative aspect-square bg-base-200 overflow-hidden border border-base-300/70">
        {media}

        {/* Signature bottom hover plate (always subtly accessible on focus) */}
        <div className="absolute inset-x-0 bottom-0 translate-y-2 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100 transition-all duration-200 ease-out bg-base-100 border-t border-base-300">
          <div className="flex items-center justify-between border-b border-base-300 text-[11px]">
            <span className="px-3 py-1.5 font-mono uppercase tracking-wider text-base-content/70 truncate">
              {comp.category || 'Hardware'}
            </span>
            <span className="bg-primary text-primary-content px-3.5 py-1.5 font-medium tracking-wide shrink-0">
              Explore
            </span>
          </div>
          <div className="px-3 py-2 flex items-baseline justify-between gap-2">
            <span className="text-xs font-medium truncate">{listing.title}</span>
            <span className="font-mono text-xs tabular-nums shrink-0">
              {listing.listingType === 'rent'
                ? `${formatNpr(listing.dailyRate)}/d`
                : formatNpr(listing.salePrice)}
            </span>
          </div>
        </div>
      </div>

      {/* Clean minimal caption beneath image */}
      <div className="pt-3 flex items-baseline justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-medium text-base-content truncate group-hover:text-primary transition-colors">
            {listing.title}
          </h3>
          <p className="text-[11px] font-mono uppercase tracking-wider text-base-content/55 mt-0.5">
            {listing.listingType === 'both'
              ? 'Buy / Rent'
              : listing.listingType === 'rent'
                ? 'Rent'
                : 'Buy'}{' '}
            · {conditionLabel(listing.condition)}
          </p>
        </div>
        <span className="font-mono text-xs tabular-nums text-base-content/85 shrink-0">
          {listing.listingType === 'rent'
            ? `${formatNpr(listing.dailyRate)}/d`
            : formatNpr(listing.salePrice)}
        </span>
      </div>
    </Link>
  );
}
