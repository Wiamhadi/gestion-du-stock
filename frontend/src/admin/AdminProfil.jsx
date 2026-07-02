import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "./AdminProfil.css";

export default function AdminProfil() {

  const navigate = useNavigate();

  const [profil, setProfil] = useState({
    nom: "Admin",
    email: "admin@restaurant.com",
    telephone: "0600000000",
    restaurant: "Restaurant 1",
    password: ""
  });

  const handleSave = () => {
    alert("Profil enregistré");
  };

  return (
    <div className="da-layout">

      {/* SIDEBAR */}
      <aside className="da-sidebar open">

        <div className="da-sidebar-logo">
          <span className="da-logo-icon">🍽</span>

          <div className="da-logo-text">
            <span className="da-logo-title">
              GESTION STOCK
            </span>

            <span className="da-logo-sub">
              CUISINE
            </span>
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

          <Link to="/admin/personnel" className="da-nav-item">
            👥 Personnel
          </Link>

          <Link to="/admin/historique" className="da-nav-item">
            📁 Historique
          </Link>

          <Link to="/admin/profil" className="da-nav-item active">
            👤 Profil
          </Link>

        </nav>

        <button
          className="da-logout"
          onClick={() => navigate("/connexion")}
        >
          🚪 Déconnexion
        </button>

      </aside>

      {/* MAIN */}
      <div className="da-main">

        <main className="da-content">

          <h2 className="da-page-title">
            👤 Mon Profil
          </h2>

          <div className="profil-card">

            <div className="profil-avatar">
              👤
            </div>

            <div className="profil-form">

              <input
                type="text"
                placeholder="Nom"
                value={profil.nom}
                onChange={(e) =>
                  setProfil({
                    ...profil,
                    nom: e.target.value
                  })
                }
              />

              <input
                type="email"
                placeholder="Email"
                value={profil.email}
                onChange={(e) =>
                  setProfil({
                    ...profil,
                    email: e.target.value
                  })
                }
              />

              <input
                type="text"
                placeholder="Téléphone"
                value={profil.telephone}
                onChange={(e) =>
                  setProfil({
                    ...profil,
                    telephone: e.target.value
                  })
                }
              />

              <input
                type="text"
                placeholder="Restaurant"
                value={profil.restaurant}
                onChange={(e) =>
                  setProfil({
                    ...profil,
                    restaurant: e.target.value
                  })
                }
              />

              <input
                type="password"
                placeholder="Nouveau mot de passe"
                value={profil.password}
                onChange={(e) =>
                  setProfil({
                    ...profil,
                    password: e.target.value
                  })
                }
              />

              <button onClick={handleSave}>
                💾 Enregistrer les modifications
              </button>

            </div>

          </div>

        </main>

      </div>

    </div>
  );
}
