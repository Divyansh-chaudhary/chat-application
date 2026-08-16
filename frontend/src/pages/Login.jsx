import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../store/useAuth";
import TextField from "../components/ui/TextField";
import PasswordField from "../components/ui/PasswordField";

const Login = () => {
  const [formData, setFormData] = useState({ email: "", password: "" });
  const { login, isLoggingIn } = useAuth();

  const handleChange = (event) => {
    setFormData({ ...formData, [event.target.name]: event.target.value });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    await login(formData);
  };

  return (
    <div className="flex min-h-full items-center justify-center bg-base-200 p-4">
      <div className="card w-full max-w-md bg-base-100 shadow-xl">
        <div className="card-body">
          <h1 className="card-title justify-center text-2xl">Log in</h1>

          <form onSubmit={handleSubmit} className="space-y-4">
            <TextField
              id="login-email"
              name="email"
              label="Email or username"
              value={formData.email}
              onChange={handleChange}
              placeholder="you@example.com"
              required
            />
            <PasswordField
              id="login-password"
              value={formData.password}
              onChange={handleChange}
              required
            />
            <button type="submit" className="btn btn-primary w-full" disabled={isLoggingIn}>
              {isLoggingIn ? "Logging in…" : "Log in"}
            </button>
          </form>

          <p className="mt-2 text-center text-sm">
            Don&apos;t have an account?{" "}
            <Link to="/signup" className="link link-primary">
              Sign up
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;
