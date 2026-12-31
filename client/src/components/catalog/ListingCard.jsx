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
        className="group flex flex-col sm:flex-row rounded-2xl bg-base-200/50 hover:bg-base-100 shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300 overflow-hidden p-2.5 sm:p-3 gap-3 sm:gap-4"
      >
        <div className="sm:w-44 h-40 sm:h-auto shrink-0 rounded-xl bg-base-200 overflow-hidden relative">
          {media}
          <span className="absolute top-2.5 left-2.5 rounded-full surface-glass px-2.5 py-0.5 text-[10px] font-mono uppercase tracking-wider text-base-content/85">
            {listing.listingType === 'both'
              ? 'Buy / Rent'
              : listing.listingType === 'rent'
                ? 'Rent'
                : 'Buy'}
          </span>
        </div>
        <div className="flex-1 p-1 sm:p-2 flex flex-col justify-between gap-3 min-w-0">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-wider text-base-content/60">
              <span className="rounded-full bg-base-300/45 px-2.5 py-0.5">{comp.category || 'Component'}</span>
              <span>{conditionLabel(listing.condition)}</span>
            </div>
            <h3 className="font-display font-medium text-base text-base-content group-hover:text-primary transition-colors line-clamp-1">
              {listing.title}
            </h3>
            <p className="text-xs text-base-content/65 line-clamp-2 text-pretty">{listing.description}</p>
          </div>

          <div className="flex items-end justify-between gap-4 pt-3">
            <div className="flex items-baseline gap-3 font-mono tabular-nums text-sm">
              {(listing.listingType === 'sale' || listing.listingType === 'both') && (
                <span className="font-medium text-base-content">{formatNpr(listing.salePrice)}</span>
              )}
              {(listing.listingType === 'rent' || listing.listingType === 'both') && (
                <span className="rounded-full bg-base-200/80 px-2.5 py-0.5 text-xs text-base-content/75">
                  {formatNpr(listing.dailyRate)}/day
                </span>
              )}
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 group-hover:bg-primary group-hover:text-primary-content px-3 py-1 text-xs font-medium text-primary transition-colors">
              Explore <ArrowUpRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </span>
          </div>
        </div>
      </Link>
    );
  }

  /* Organic Gallery Grid Card */
  return (
    <Link to={`/listings/${listing._id}`} className="group block h-full">
      <div className="relative aspect-square rounded-2xl bg-base-200 overflow-hidden shadow-sm transition-all duration-300 ease-out group-hover:-translate-y-1 group-hover:shadow-xl">
        {media}

        {/* Floating top-left frosted pill */}
        <span className="absolute top-3 left-3 rounded-full surface-glass px-3 py-1 text-[10px] font-mono uppercase tracking-wider text-base-content/85 transition-transform duration-200 group-hover:scale-105">
          {listing.listingType === 'both'
            ? 'Buy / Rent'
            : listing.listingType === 'rent'
              ? 'Rent'
              : 'Buy'}
        </span>

        {/* Floating frosted glass bottom hover dock */}
        <div className="absolute inset-x-2.5 bottom-2.5 translate-y-3 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100 transition-all duration-250 ease-out rounded-xl surface-glass p-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[10px] font-mono uppercase tracking-wider text-base-content/60 truncate">
                {comp.category || 'Hardware'}
              </p>
              <p className="text-xs font-medium truncate text-base-content">{listing.title}</p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-primary text-primary-content px-3 py-1.5 text-[11px] font-medium shrink-0 shadow-sm">
              Explore <ArrowUpRight className="size-3" />
            </span>
          </div>
        </div>
      </div>

      {/* Clean minimal caption beneath image */}
      <div className="pt-3.5 px-1 flex items-baseline justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-medium text-base-content truncate group-hover:text-primary transition-colors">
            {listing.title}
          </h3>
          <p className="text-[11px] font-mono uppercase tracking-wider text-base-content/55 mt-0.5">
            {conditionLabel(listing.condition)} · {comp.category || 'Part'}
          </p>
        </div>
        <span className="font-mono text-xs font-medium tabular-nums text-base-content/90 shrink-0 rounded-full bg-base-200/70 px-2.5 py-0.5">
          {listing.listingType === 'rent'
            ? `${formatNpr(listing.dailyRate)}/d`
            : formatNpr(listing.salePrice)}
        </span>
      </div>
    </Link>
  );
}
