// ============================================================
// Fichier : frontend/src/App.jsx
// Rôle : définir toutes les routes de l'application React
// ============================================================

// Outils de navigation fournis par React Router
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

// ============================================================
// PAGES PUBLIQUES
// ============================================================

import Accueil from "./pages/Accueil";
import Connexion from "./pages/Connexion";
import Inscription from "./pages/Inscription";

// ============================================================
// PAGES ADMINISTRATEUR
// ============================================================

import DashboardAdmin from "./admin/DashboardAdmin";
import AdminStock from "./admin/AdminStock";
import AdminCommandes from "./admin/AdminCommandes";
import AdminPersonnel from "./admin/AdminPersonnel";
import AdminHistorique from "./admin/AdminHistorique";
import AdminProfil from "./admin/AdminProfil";

// ============================================================
// PAGES CUISINIER
// ============================================================

import DashboardCuisinier from "./cuisinier/DashboardCuisinier";
import StockCuisinier from "./cuisinier/StockCuisinier";
import InventaireCuisinier from "./cuisinier/InventaireCuisinier";
import CommanderArticle from "./cuisinier/CommanderArticle";
import Panier from "./cuisinier/Panier";
import ProfilCuisinier from "./cuisinier/ProfilCuisinier";

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* ==================================================
            ROUTES PUBLIQUES
        ================================================== */}

        {/* Page permettant de choisir connexion ou inscription */}
        <Route path="/" element={<Accueil />} />

        {/* Page de connexion */}
        <Route
          path="/connexion"
          element={<Connexion />}
        />

        {/* Page d'inscription */}
        <Route
          path="/inscription"
          element={<Inscription />}
        />

        {/* ==================================================
            ROUTES ADMINISTRATEUR
        ================================================== */}

        <Route
          path="/admin/dashboard"
          element={<DashboardAdmin />}
        />

        <Route
          path="/admin/stock"
          element={<AdminStock />}
        />

        <Route
          path="/admin/commandes"
          element={<AdminCommandes />}
        />

        <Route
          path="/admin/personnel"
          element={<AdminPersonnel />}
        />

        <Route
          path="/admin/historique"
          element={<AdminHistorique />}
        />

        <Route
          path="/admin/profil"
          element={<AdminProfil />}
        />

        {/* ==================================================
            ROUTES CUISINIER
        ================================================== */}

        <Route
          path="/cuisinier/dashboard"
          element={<DashboardCuisinier />}
        />

        <Route
          path="/cuisinier/stock"
          element={<StockCuisinier />}
        />

        <Route
          path="/cuisinier/inventaire"
          element={<InventaireCuisinier />}
        />

        <Route
          path="/cuisinier/commandes"
          element={<CommanderArticle />}
        />

        <Route
          path="/cuisinier/panier"
          element={<Panier />}
        />

        <Route
          path="/cuisinier/profil"
          element={<ProfilCuisinier />}
        />

        {/* ==================================================
            ROUTE INTROUVABLE
        ================================================== */}

        {/* Toute adresse inconnue renvoie vers l'accueil */}
        <Route
          path="*"
          element={<Navigate to="/" replace />}
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
