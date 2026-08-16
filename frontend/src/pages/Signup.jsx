import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { ArrowLeft, ArrowRight, Check, SkipForward } from "lucide-react";
import { useAuth } from "../store/useAuth";
import { axiosInstance } from "../lib/axios";
import TextField from "../components/ui/TextField";
import PasswordField from "../components/ui/PasswordField";

const steps = [
  { key: "fullName", label: "What's your name?", type: "text", placeholder: "Full name" },
  { key: "username", label: "Choose a username", type: "text", placeholder: "username" },
  { key: "email", label: "What's your email?", type: "email", placeholder: "you@example.com" },
  { key: "password", label: "Create a password", type: "password", placeholder: "At least 6 characters" },
  { key: "profilePic", label: "Add a profile picture", type: "file", optional: true },
  { key: "about", label: "Tell people about yourself", type: "textarea", placeholder: "A short bio", optional: true },
  { key: "phone", label: "Add your phone number", type: "tel", placeholder: "Phone number", optional: true },
];

const Signup = () => {
  const [step, setStep] = useState(0);
  const [fieldError, setFieldError] = useState("");
  const [usernameStatus, setUsernameStatus] = useState("");
  const [formData, setFormData] = useState({
    fullName: "",
    username: "",
    email: "",
    password: "",
    profilePic: "",
    about: "",
    phone: "",
  });
  const { isSignup, isSigningUp } = useAuth();
  const isLastStep = step >= steps.length - 1;
  const current = steps[Math.min(step, steps.length - 1)];

  useEffect(() => {
    if (!current || current.key !== "username") return;
    const username = formData.username.trim();
    if (username.length < 3) {
      setUsernameStatus(username ? "Username must be at least 3 characters" : "");
      return;
    }
    setUsernameStatus("Checking…");
    const timer = setTimeout(async () => {
      try {
        const { data } = await axiosInstance.get(
          `/auth/check-username/${encodeURIComponent(username)}`
        );
        setUsernameStatus(data.available ? "Available" : "This username is already taken");
      } catch {
        setUsernameStatus("Unable to check username");
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [current, formData.username]);

  const update = (value) => {
    setFieldError("");
    setFormData((previous) => ({ ...previous, [current.key]: value }));
  };

  const validate = () => {
    const value = formData[current.key];
    if (current.optional) return true;

    if (!String(value || "").trim()) {
      setFieldError(`${current.label} is required`);
      toast.error(`${current.label} is required`);
      return false;
    }

    if (current.key === "username") {
      if (usernameStatus === "Checking…") {
        setFieldError("Still checking username availability");
        toast.error("Wait until username check finishes");
        return false;
      }
      if (usernameStatus !== "Available" || !/^[a-zA-Z0-9_]{3,30}$/.test(value)) {
        setFieldError("Choose an available username (letters, numbers, underscores)");
        toast.error("Choose an available username (letters, numbers, and underscores only)");
        return false;
      }
    }

    if (current.key === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setFieldError("Enter a valid email");
      toast.error("Enter a valid email");
      return false;
    }

    if (current.key === "password" && value.length < 6) {
      setFieldError("Password must be at least 6 characters");
      toast.error("Password must be at least 6 characters");
      return false;
    }

    return true;
  };

  const submitSignup = () => isSignup(formData);

  const next = async (event) => {
    event?.preventDefault?.();
    if (isSigningUp) return;
    if (!validate()) return;
    if (isLastStep) return submitSignup();
    setFieldError("");
    setStep((value) => Math.min(value + 1, steps.length - 1));
  };

  const skip = (event) => {
    event.preventDefault();
    if (!current.optional || isSigningUp) return;
    // Last optional step: Skip = finish signup, never advance past the wizard
    if (isLastStep) {
      submitSignup();
      return;
    }
    setFieldError("");
    setStep((value) => Math.min(value + 1, steps.length - 1));
  };

  const onFile = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please choose an image file");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be under 5MB");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => update(reader.result);
    reader.readAsDataURL(file);
  };

  const usernameHintClass =
    usernameStatus === "Available"
      ? "text-success"
      : usernameStatus === "Checking…"
        ? "text-base-content/60"
        : "text-error";

  return (
    <div className="flex min-h-full items-center justify-center bg-base-200 p-4">
      <div className="card w-full max-w-md bg-base-100 shadow-xl">
        <form className="card-body" onSubmit={next}>
          <p className="text-sm text-base-content/60">
            Step {step + 1} of {steps.length}
          </p>
          <progress
            className="progress progress-primary w-full"
            value={step + 1}
            max={steps.length}
          />
          <h1 className="card-title mt-3 text-2xl">{current.label}</h1>

          <div className="py-3">
            {current.type === "file" ? (
              <>
                <input
                  type="file"
                  accept="image/*"
                  onChange={onFile}
                  className="file-input file-input-bordered w-full"
                />
                {formData.profilePic && (
                  <img
                    src={formData.profilePic}
                    alt="Profile preview"
                    className="mt-3 h-20 w-20 rounded-full object-cover"
                  />
                )}
              </>
            ) : current.type === "password" ? (
              <PasswordField
                id="signup-password"
                label=""
                value={formData.password}
                onChange={(event) => update(event.target.value)}
                placeholder={current.placeholder}
                error={fieldError}
                autoComplete="new-password"
              />
            ) : current.type === "textarea" ? (
              <TextField
                type="textarea"
                id="signup-about"
                value={formData.about}
                onChange={(event) => update(event.target.value)}
                placeholder={current.placeholder}
                maxLength={250}
                error={fieldError}
              />
            ) : (
              <TextField
                id={`signup-${current.key}`}
                type={current.type}
                value={formData[current.key]}
                onChange={(event) => update(event.target.value)}
                placeholder={current.placeholder}
                autoFocus
                error={fieldError}
              />
            )}

            {current.key === "username" && usernameStatus && (
              <p className={`mt-2 text-sm ${usernameHintClass}`}>{usernameStatus}</p>
            )}
          </div>

          <div className="flex justify-between gap-2">
            {step ? (
              <button
                type="button"
                onClick={() => {
                  setFieldError("");
                  setStep((value) => value - 1);
                }}
                className="btn btn-ghost"
              >
                <ArrowLeft size={18} /> Back
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              {current.optional && (
                <button type="button" onClick={skip} className="btn btn-ghost">
                  <SkipForward size={18} /> Skip
                </button>
              )}
              <button type="submit" disabled={isSigningUp} className="btn btn-primary">
                {isLastStep ? (
                  <>
                    <Check size={18} /> {isSigningUp ? "Creating…" : "Create account"}
                  </>
                ) : (
                  <>
                    Continue <ArrowRight size={18} />
                  </>
                )}
              </button>
            </div>
          </div>

          <p className="mt-4 text-center text-sm">
            Already have an account?{" "}
            <Link to="/login" className="link link-primary">
              Log in
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
};

export default Signup;
