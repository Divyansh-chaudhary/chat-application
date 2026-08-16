const TextField = ({
  id,
  label,
  type = "text",
  value,
  onChange,
  placeholder,
  required,
  disabled,
  error,
  hint,
  className = "",
  autoFocus,
  maxLength,
  name,
}) => {
  const inputId = id || name || label?.toLowerCase().replace(/\s+/g, "-");

  return (
    <div className={`form-control w-full ${className}`}>
      {label && (
        <label htmlFor={inputId} className="label py-1">
          <span className="label-text">{label}</span>
        </label>
      )}
      {type === "textarea" ? (
        <textarea
          id={inputId}
          name={name}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          disabled={disabled}
          maxLength={maxLength}
          className={`textarea textarea-bordered w-full ${error ? "textarea-error" : ""}`}
          autoFocus={autoFocus}
        />
      ) : (
        <input
          id={inputId}
          name={name}
          type={type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          required={required}
          disabled={disabled}
          maxLength={maxLength}
          className={`input input-bordered w-full ${error ? "input-error" : ""}`}
          autoFocus={autoFocus}
        />
      )}
      {error && <p className="text-error text-sm mt-1">{error}</p>}
      {hint && !error && <p className="text-sm mt-1 text-base-content/60">{hint}</p>}
    </div>
  );
};

export default TextField;
