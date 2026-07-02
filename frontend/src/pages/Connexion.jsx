import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import "./Auth.css";

const passwordRules = [
  { label: "Au moins une majuscule", test: (p) => /[A-Z]/.test(p) },
  { label: "Au moins une minuscule", test: (p) => /[a-z]/.test(p) },
  { label: "Au moins un chiffre",    test: (p) => /[0-9]/.test(p) },
  { label: "Au moins un caractère spécial (!@#$...)", test: (p) => /[^A-Za-z0-9]/.test(p) },
];

export default function Connexion() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    email: "",
    role: "",
    password: "",
    remember: false,
  });
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({ ...prev, [name]: type === "checkbox" ? checked : value }));
    setErrors((prev) => ({ ...prev, [name]: "", global: "" }));
  };

  const validate = () => {
    const newErrors = {};
    const failedRules = passwordRules.filter((r) => !r.test(form.password));
    if (failedRules.length > 0) {
      newErrors.password = failedRules.map((r) => r.label);
    }
    if (!form.role) {
      newErrors.role = "Veuillez choisir un rôle.";
    }
    return newErrors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
  
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }
  
    try {
      const res = await fetch("http://localhost:5000/api/auth/connexion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: form.email,
          password: form.password,
          role: form.role,
        }),
      });
      
      const data = await res.json();
      
      if (!res.ok) {
        setErrors({ global: data.message });
        return;
      }
      
      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));
      
      // 🔥 REDIRECTION SELON ROLE
      if (data.user.role === "admin") {
        navigate("/admin/dashboard");
      } else if (data.user.role === "cuisinier") {
        navigate("/cuisinier/dashboard");
      } else {
        navigate("/dashboard");
      }
  
    } catch (err) {
      setErrors({ global: "Erreur de connexion au serveur." });
    }
  };

  const pwdChecks = passwordRules.map((r) => ({
    label: r.label,
    ok: r.test(form.password),
  }));

  return (
    <div className="auth-bg">
      <div className="auth-card">
        <div className="auth-logo">
          <div className="logo-icon">🍽</div>
          <h1 className="auth-title">GESTION DE STOCK CUISINE</h1>
          <p className="auth-subtitle">Connectez-vous à votre compte</p>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          {/* Email */}
          <div className="input-group">
            <span className="input-icon">✉</span>
            <input
              type="email"
              name="email"
              placeholder="Email"
              value={form.email}
              onChange={handleChange}
              required
              className="auth-input"
            />
          </div>

          {/* Rôle */}
          <div className="input-group">
            <span className="input-icon">🎭</span>
            <select
              name="role"
              value={form.role}
              onChange={handleChange}
              className={`auth-input auth-select ${!form.role ? "placeholder-select" : ""}`}
            >
              <option value="" disabled>Choisir un rôle</option>
              <option value="admin">Admin</option>
              <option value="cuisinier">Cuisinier</option>
            </select>
          </div>
          {errors.role && <p className="field-error">⚠ {errors.role}</p>}

          {/* Mot de passe */}
          <div className="input-group">
            <span className="input-icon">🔒</span>
            <input
              type={showPassword ? "text" : "password"}
              name="password"
              placeholder="Mot de passe"
              value={form.password}
              onChange={handleChange}
              required
              className={`auth-input ${errors.password ? "input-error" : ""}`}
            />
            <button
              type="button"
              className="toggle-pw"
              onClick={() => setShowPassword((v) => !v)}
            >
              {showPassword ? "🙈" : "👁"}
            </button>
          </div>

          {/* Indicateurs critères */}
          {form.password && (
            <ul className="pw-checks">
              {pwdChecks.map((c) => (
                <li key={c.label} className={c.ok ? "check-ok" : "check-fail"}>
                  {c.ok ? "✔" : "✘"} {c.label}
                </li>
              ))}
            </ul>
          )}
          {errors.password && <p className="field-error">⚠ Critères non respectés</p>}

          {/* Options */}
          <div className="auth-options">
            <label className="remember-me">
              <input
                type="checkbox"
                name="remember"
                checked={form.remember}
                onChange={handleChange}
              />
              <span>Se souvenir de moi</span>
            </label>
            <a href="#" className="forgot-link">Mot de passe oublié ?</a>
          </div>

          {/* Erreur globale serveur */}
          {errors.global && <p className="field-error">⚠ {errors.global}</p>}

          <button type="submit" className="auth-btn">Se connecter</button>
        </form>

        <p className="auth-redirect">
          Pas encore de compte ?{" "}
          <Link to="/inscription" className="auth-link">S'inscrire</Link>
        </p>
      </div>
    </div>
  );
}
