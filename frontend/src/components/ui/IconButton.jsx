const IconButton = ({
  children,
  label,
  onClick,
  type = "button",
  className = "",
  disabled = false,
}) => (
  <button
    type={type}
    onClick={onClick}
    disabled={disabled}
    aria-label={label}
    className={`btn btn-ghost btn-sm btn-square ${className}`}
  >
    {children}
  </button>
);

export default IconButton;
