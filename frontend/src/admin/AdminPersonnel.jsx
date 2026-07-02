import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "./AdminPersonnel.css";

export default function AdminPersonnel() {

  const navigate = useNavigate();

  // ================= STATE =================
  const [personnel, setPersonnel] = useState([]);

  const [form, setForm] = useState({
    nom: "",
    role: "cuisinier",
    restaurant_id: 1,
  });

  // ================= LOAD =================
  useEffect(() => {
    fetch("http://localhost:5000/api/admin/personnel")
      .then(res => res.json())
      .then(data => {
        setPersonnel(Array.isArray(data) ? data : []);
      });
  }, []);

  // ================= ADD =================
  const addPersonnel = async () => {
    await fetch("http://localhost:5000/api/admin/personnel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });

    window.location.reload();
  };

  // ================= DELETE =================
  const deletePersonnel = async (id) => {
    await fetch(`http://localhost:5000/api/admin/personnel/${id}`, {
      method: "DELETE",
    });

    setPersonnel(personnel.filter(p => p.id !== id));
  };

  return (
    <div className="da-layout">

      {/* ================= SIDEBAR ================= */}
      <aside className="da-sidebar open">

        <div className="da-sidebar-logo">
          <span className="da-logo-icon">🍽</span>

          <div className="da-logo-text">
            <span className="da-logo-title">GESTION STOCK</span>
            <span className="da-logo-sub">ADMIN</span>
          </div>
        </div>

        <nav className="da-nav">

          <Link to="/admin/dashboard" className="da-nav-item">
            📊 Dashboard
          </Link>

          <Link to="/admin/stock" className="da-nav-item">
            📦 Stock
          </Link>

          <Link to="/admin/commandes" className="da-nav-item">
            🛒 Commandes
          </Link>

          <Link to="/admin/personnel" className="da-nav-item active">
            👥 Personnel
          </Link>

          <Link to="/admin/historique" className="da-nav-item">
            📁 Historique
          </Link>

          <Link to="/admin/parametres" className="da-nav-item">
          👤  Profil
          </Link>

        </nav>

        <button className="da-logout" onClick={() => navigate("/connexion")}>
          🚪 Déconnexion
        </button>

      </aside>

      {/* ================= MAIN ================= */}
      <div className="da-main">

        <main className="da-content">

          <h2 className="da-page-title">👥 Gestion du personnel</h2>

          {/* FORM */}
          <div className="perso-form">

            <input
              placeholder="Nom"
              onChange={(e) => setForm({ ...form, nom: e.target.value })}
            />

            <select
              onChange={(e) => setForm({ ...form, role: e.target.value })}
            >
              <option value="cuisinier">Cuisinier</option>
              <option value="serveur">Serveur</option>
              <option value="manager">Manager</option>
            </select>

            <select
              onChange={(e) => setForm({ ...form, restaurant_id: e.target.value })}
            >
              <option value="1">Restaurant Cedars Paris</option>
              <option value="2">Restaurant Cedars Montreuille</option>
              <option value="3">Restaurant Cedars Courbevoie</option>
            </select>

            <button onClick={addPersonnel}>
              ➕ Ajouter
            </button>

          </div>

          {/* LIST */}
          <div className="perso-list">

            {personnel.map((p) => (
              <div key={p.id} className="perso-card">

                <div>
                  <h3>{p.nom}</h3>
                  <p>{p.role}</p>
                  <p>Restaurant {p.restaurant_id}</p>
                </div>

                <button onClick={() => deletePersonnel(p.id)}>
                  🗑 Supprimer
                </button>

              </div>
            ))}

          </div>

        </main>

      </div>
    </div>
  );
}
