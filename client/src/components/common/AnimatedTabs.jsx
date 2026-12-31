import { useLayoutEffect, useRef, useState } from 'react';

/**
 * Smooth sliding-indicator tabs supporting 'pill' and 'underline' variants.
 * Measures the active tab button dynamically so any label length glides smoothly.
 */
export default function AnimatedTabs({
  tabs = [],
  activeId,
  onChange,
  variant = 'pill',
  ariaLabel = 'Tabs',
  className = '',
}) {
  const containerRef = useRef(null);
  const btnRefs = useRef({});
  const [indicator, setIndicator] = useState({ left: 0, width: 0, ready: false });

  useLayoutEffect(() => {
    const update = () => {
      const container = containerRef.current;
      const activeBtn = btnRefs.current[activeId];
      if (!container || !activeBtn) return;
      setIndicator({
        left: activeBtn.offsetLeft,
        width: activeBtn.offsetWidth,
        ready: true,
      });
    };

    update();
    const container = containerRef.current;
    let ro;
    if (typeof ResizeObserver !== 'undefined' && container) {
      ro = new ResizeObserver(update);
      ro.observe(container);
    }
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('resize', update);
      ro?.disconnect();
    };
  }, [activeId, tabs]);

  if (variant === 'underline') {
    return (
      <div className={`overflow-x-auto max-w-full ${className}`}>
        <div
          ref={containerRef}
          role="tablist"
          aria-label={ariaLabel}
          className="relative inline-flex min-w-full sm:min-w-0 border-b border-base-300"
        >
          {indicator.ready && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-[-1px] h-[2px] bg-primary transition-[transform,width] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]"
              style={{
                width: `${indicator.width}px`,
                transform: `translateX(${indicator.left}px)`,
              }}
            />
          )}
          {tabs.map((tab) => {
            const active = tab.id === activeId;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  btnRefs.current[tab.id] = el;
                }}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChange(tab.id)}
                className={`relative px-3.5 py-2.5 text-xs sm:text-sm font-medium whitespace-nowrap inline-flex items-center gap-1.5 transition-colors duration-200 ${
                  active ? 'text-primary' : 'text-base-content/60 hover:text-base-content'
                }`}
              >
                <span>{tab.label}</span>
                {tab.badge > 0 && (
                  <span
                    className={`min-w-4 h-4 px-1 rounded-full font-mono text-[10px] inline-flex items-center justify-center tabular-nums ${
                      tab.badgeTone === 'error'
                        ? 'bg-error/15 text-error'
                        : 'bg-warning/20 text-warning'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className={`overflow-x-auto max-w-full ${className}`}>
      <div
        ref={containerRef}
        role="tablist"
        aria-label={ariaLabel}
        className="relative inline-flex items-center rounded-full bg-base-200 border border-base-300 p-1"
      >
        {indicator.ready && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1 bottom-1 left-0 rounded-full bg-primary shadow-sm transition-[transform,width] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]"
            style={{
              width: `${indicator.width}px`,
              transform: `translateX(${indicator.left}px)`,
            }}
          />
        )}
        {tabs.map((tab) => {
          const active = tab.id === activeId;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                btnRefs.current[tab.id] = el;
              }}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(tab.id)}
              className={`relative z-10 px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap inline-flex items-center gap-1.5 transition-colors duration-200 active:scale-95 ${
                active
                  ? 'text-primary-content'
                  : 'text-base-content/70 hover:text-base-content'
              }`}
            >
              <span>{tab.label}</span>
              {tab.badge > 0 && (
                <span
                  className={`min-w-4 h-4 px-1 rounded-full font-mono text-[10px] inline-flex items-center justify-center tabular-nums ${
                    active ? 'bg-primary-content/20 text-primary-content' : 'bg-base-300 text-base-content/80'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
