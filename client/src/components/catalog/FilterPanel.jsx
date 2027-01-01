const CATEGORIES = [
  'Microcontroller Board',
  'Sensor',
  'Display',
  'Actuator',
  'Communication',
  'Accessory',
];

const INTERFACES = ['digital', 'analog', 'pwm', 'i2c', 'spi', 'uart'];

export default function FilterPanel({ filters, onChange, onReset }) {
  const set = (key, value) => onChange({ ...filters, [key]: value, page: 1 });

  return (
    <div className="surface-soft p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-display font-semibold text-sm">Filters</h2>
        <button
          type="button"
          onClick={onReset}
          className="rounded-full bg-base-100 hover:bg-primary hover:text-primary-content px-3 py-1 text-xs font-medium shadow-sm transition-colors cursor-pointer"
        >
          Reset
        </button>
      </div>

      <label className="block space-y-1">
        <span className="text-xs font-medium">Listing Type</span>
        <select
          className="select select-sm select-bordered w-full"
          value={filters.type}
          onChange={(e) => set('type', e.target.value)}
        >
          <option value="">All (Sale &amp; Rent)</option>
          <option value="sale">For Sale</option>
          <option value="rent">For Rent</option>
          <option value="both">Sale &amp; Rent</option>
        </select>
      </label>

      <label className="block space-y-1">
        <span className="text-xs font-medium">Category</span>
        <select
          className="select select-sm select-bordered w-full"
          value={filters.category}
          onChange={(e) => set('category', e.target.value)}
        >
          <option value="">All Categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </label>

      <label className="block space-y-1">
        <span className="text-xs font-medium">Condition</span>
        <select
          className="select select-sm select-bordered w-full"
          value={filters.condition}
          onChange={(e) => set('condition', e.target.value)}
        >
          <option value="">Any Condition</option>
          <option value="new">Brand New</option>
          <option value="like_new">Used — Like New</option>
          <option value="good">Used — Good</option>
          <option value="fair">Used — Fair</option>
        </select>
      </label>

      <label className="block space-y-1">
        <span className="text-xs font-medium">Logic Voltage</span>
        <select
          className="select select-sm select-bordered w-full"
          value={filters.logicVoltage}
          onChange={(e) => set('logicVoltage', e.target.value)}
        >
          <option value="">Any Voltage</option>
          <option value="3.3">3.3 V</option>
          <option value="5">5 V</option>
          <option value="2.8">2.8 V</option>
        </select>
      </label>

      <label className="block space-y-1">
        <span className="text-xs font-medium">Interface</span>
        <select
          className="select select-sm select-bordered w-full"
          value={filters.interface}
          onChange={(e) => set('interface', e.target.value)}
        >
          <option value="">Any Interface</option>
          {INTERFACES.map((i) => (
            <option key={i} value={i}>{i.toUpperCase()}</option>
          ))}
        </select>
      </label>

      <div className="grid grid-cols-2 gap-2">
        <label className="block space-y-1">
          <span className="text-xs font-medium">Min NPR</span>
          <input
            type="number"
            min="0"
            className="input input-sm input-bordered w-full"
            value={filters.minPrice}
            onChange={(e) => set('minPrice', e.target.value)}
            placeholder="0"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-xs font-medium">Max NPR</span>
          <input
            type="number"
            min="0"
            className="input input-sm input-bordered w-full"
            value={filters.maxPrice}
            onChange={(e) => set('maxPrice', e.target.value)}
            placeholder="5000"
          />
        </label>
      </div>
    </div>
  );
}
