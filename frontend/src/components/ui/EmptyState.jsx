const EmptyState = ({ icon: Icon, title, description, className = "" }) => (
  <div className={`flex flex-col items-center justify-center text-center px-4 ${className}`}>
    {Icon && <Icon className="size-14 text-base-content/40 mb-4" aria-hidden />}
    {title && <h2 className="text-xl font-semibold text-base-content">{title}</h2>}
    {description && <p className="text-base-content/60 mt-2 max-w-sm">{description}</p>}
  </div>
);

export default EmptyState;
