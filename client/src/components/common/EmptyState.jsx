export default function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="border border-dashed border-base-300 rounded-box p-10 text-center bg-base-100">
      {Icon && <Icon className="w-10 h-10 mx-auto text-base-content/40 mb-3" />}
      <h3 className="text-base font-semibold">{title}</h3>
      {description && <p className="text-sm text-base-content/70 mt-1 max-w-md mx-auto">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
