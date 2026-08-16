import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";

const PasswordField = ({
  id = "password",
  label = "Password",
  value,
  onChange,
  placeholder = "Enter your password",
  required,
  name = "password",
  error,
  autoComplete = "current-password",
}) => {
  const [show, setShow] = useState(false);

  return (
    <div className="form-control w-full">
      {label && (
        <label htmlFor={id} className="label py-1">
          <span className="label-text">{label}</span>
        </label>
      )}
      <div className="relative">
        <input
          id={id}
          name={name}
          type={show ? "text" : "password"}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          required={required}
          autoComplete={autoComplete}
          className={`input input-bordered w-full pr-10 ${error ? "input-error" : ""}`}
        />
        <button
          type="button"
          onClick={() => setShow((v) => !show)}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-base-content/50"
          aria-label={show ? "Hide password" : "Show password"}
        >
          {show ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
      {error && <p className="text-error text-sm mt-1">{error}</p>}
    </div>
  );
};

export default PasswordField;
