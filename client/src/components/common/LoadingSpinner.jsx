export default function LoadingSpinner({ label = 'Loading...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 gap-3 text-base-content/70">
      <span className="loading loading-spinner loading-md text-primary" />
      <span className="text-sm">{label}</span>
    </div>
  );
}
