import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "./AdminCommandes.css";

export default function AdminCommandes() {

  // ================= NAV =================
  const navigate = useNavigate();

  // ================= STATE =================
  const [commandes, setCommandes] = useState([]);
  const [search, setSearch] = useState("");

  // ================= LOAD COMMANDES =================
  useEffect(() => {
    fetch("http://localhost:5000/api/commandes")
      .then(res => res.json())
      .then(data => {
        console.log("COMMANDES =", data); // debug
        setCommandes(Array.isArray(data) ? data : []);
      });
  }, []);

  // ================= UPDATE STATUS =================
  const updateStatus = async (id, status) => {
    await fetch(`http://localhost:5000/api/commandes/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status })
    });

    setCommandes(prev =>
      prev.map(c => c.id === id ? { ...c, status } : c)
    );
  };

  // ================= DELETE =================
  const deleteCommande = async (id) => {
    await fetch(`http://localhost:5000/api/commandes/${id}`, {
      method: "DELETE",
    });

    setCommandes(prev => prev.filter(c => c.id !== id));
  };

  // ================= FILTER =================
  const filtered = commandes.filter(c =>
    (c.id + "").includes(search) ||
    (c.status || "").toLowerCase().includes(search.toLowerCase())
  );

  // ================= UI =================
  return (
    <div className="da-layout">

      {/* SIDEBAR */}
      <aside className="da-sidebar open">

        <div className="da-sidebar-logo">
          <span className="da-logo-icon">🍽</span>
          <div className="da-logo-text">
            <span className="da-logo-title">GESTION STOCK</span>
            <span className="da-logo-sub">CUISINE</span>
          </div>
        </div>

        <nav className="da-nav">

          <Link to="/admin/dashboard" className="da-nav-item">
            📊 Dashboard
          </Link>

          <Link to="/admin/stock" className="da-nav-item">
            📦 Stock
          </Link>

          <Link to="/admin/commandes" className="da-nav-item active">
            🛒 Commandes
          </Link>

          <Link to="/admin/personnel" className="da-nav-item">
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

      {/* MAIN */}
      <div className="da-main">

        <main className="da-content">

          <h2 className="da-page-title">🛒 Commandes Admin</h2>

          {/* SEARCH */}
          <input
            placeholder="🔎 rechercher (id / status)..."
            onChange={(e) => setSearch(e.target.value)}
          />

          {/* LIST */}
          <div className="cmd-list">

            {filtered.map(cmd => (

              <div key={cmd.id} className="cmd-card">

                <div>
                  <h3>Commande #{cmd.id}</h3>

                  <p>User ID: {cmd.user_id}</p>
                  <p>Total: {cmd.total} €</p>

                  <span className={`status ${cmd.status}`}>
                    {cmd.status}
                  </span>
                </div>

                <div className="cmd-actions">

                  <button onClick={() => updateStatus(cmd.id, "validee")}>
                    ✅ Valider
                  </button>

                  <button onClick={() => updateStatus(cmd.id, "suspendue")}>
                    ⏸ Suspendre
                  </button>

                  <button onClick={() => deleteCommande(cmd.id)}>
                    ❌ Annuler
                  </button>

                </div>

              </div>

            ))}

          </div>

        </main>

      </div>

    </div>
  );
}
