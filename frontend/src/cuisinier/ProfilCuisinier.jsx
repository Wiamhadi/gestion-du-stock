import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./ProfilCuisinier.css";

export default function ProfilCuisinier() {
  const navigate = useNavigate();

  // 👤 user connecté
  const [user, setUser] = useState(null);

  // 📦 commandes du user
  const [commandes, setCommandes] = useState([]);

  // 🔐 champs changement password
  const [oldPass, setOldPass] = useState("");
  const [newPass, setNewPass] = useState("");

  // =========================
  // LOAD USER + COMMANDES
  // =========================
  useEffect(() => {
    const data = JSON.parse(localStorage.getItem("user"));
    const token = localStorage.getItem("token");

    if (!data || !token) {
      navigate("/connexion");
      return;
    }

    setUser(data);

    // 📦 récupérer commandes user
    fetch("http://localhost:5000/api/cuisinier/commandes", {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })
      .then((res) => res.json())
      .then((data) => setCommandes(data))
      .catch((err) => console.log(err));
  }, []);

  // =========================
  // LOGOUT
  // =========================
  const logout = () => {
    localStorage.clear();
    navigate("/connexion");
  };

  // =========================
  // CHANGE PASSWORD (mock)
  // =========================
  const changePassword = async () => {
    alert("Fonction à connecter au backend 🔥");
    setOldPass("");
    setNewPass("");
  };

  if (!user) return <p>Chargement...</p>;

  return (
    <div className="profil-layout">

      {/* ================= SIDEBAR ================= */}
      <div className="dc-sidebar">

        <h2 className="dc-logo">👨‍🍳 Cuisinier</h2>

        <div className="dc-menu">
          <p onClick={() => navigate("/cuisinier/dashboard")}>Dashboard</p>
          <p onClick={() => navigate("/cuisinier/commandes")}>Commandes</p>
          <p onClick={() => navigate("/cuisinier/stock")}>Stock</p>
          <p onClick={() => navigate("/cuisinier/panier")}>Panier</p>
          <p className="active">Profil</p>
        </div>

        <button className="dc-logout" onClick={logout}>
          Déconnexion
        </button>
      </div>

      {/* ================= CONTENT ================= */}
      <div className="profil-container">

        {/* HEADER */}
        <div className="profil-header">
          <h2>👤 Mon Profil</h2>
        </div>

        {/* INFO USER */}
        <div className="profil-card">
          <p><b>Nom :</b> {user.nom}</p>
          <p><b>Rôle :</b> {user.role}</p>
        </div>

        {/* CHANGE PASSWORD */}
        <div className="profil-section">
          <h3>🔐 Changer mot de passe</h3>

          <input
            type="password"
            placeholder="Ancien mot de passe"
            value={oldPass}
            onChange={(e) => setOldPass(e.target.value)}
          />

          <input
            type="password"
            placeholder="Nouveau mot de passe"
            value={newPass}
            onChange={(e) => setNewPass(e.target.value)}
          />

          <button onClick={changePassword}>
            Modifier
          </button>
        </div>

        {/* COMMANDES */}
        <div className="profil-section">
          <h3>📦 Mes commandes</h3>

          {commandes.length === 0 ? (
            <p>Aucune commande</p>
          ) : (
            commandes.map((cmd) => (
              <div key={cmd.id} className="cmd-item">
                <span>Commande #{cmd.id}</span>
                <span>{cmd.total} €</span>
                <span>{cmd.status}</span>
              </div>
            ))
          )}
        </div>

      </div>
    </div>
  );
}
