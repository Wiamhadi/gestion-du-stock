import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Connexion from "./pages/Connexion";
import Inscription from "./pages/Inscription";
import DashboardAdmin from "./admin/DashboardAdmin";
import DashboardCuisinier from "./cuisinier/DashboardCuisinier";
import StockCuisinier from "./cuisinier/StockCuisinier";
import CommanderArticle from "./cuisinier/CommanderArticle";
import Panier from "./cuisinier/Panier";
import ProfilCuisinier from "./cuisinier/ProfilCuisinier";
import AdminStock from "./admin/AdminStock";
import AdminCommandes from "./admin/AdminCommandes";
import AdminPersonnel from "./admin/AdminPersonnel"
import AdminHistorique from "./admin/AdminHistorique";
import AdminProfil from "./admin/AdminProfil";



function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/connexion" element={<Connexion />} />
        <Route path="/inscription" element={<Inscription />} />
        <Route path="*" element={<Navigate to="/connexion" />} />
        <Route path="/admin/dashboard" element={<DashboardAdmin />} />
        <Route path="/cuisinier/dashboard"element={<DashboardCuisinier />}/>
        <Route path="/cuisinier/stock" element={<StockCuisinier />} />  
        <Route path="/cuisinier/commandes" element={<CommanderArticle />} />
        <Route path="/cuisinier/panier" element={<Panier />} /> 
        <Route path="/cuisinier/profil" element={<ProfilCuisinier />} />
        <Route path="/admin/stock" element={<AdminStock />} />
        <Route path="/admin/commandes" element={<AdminCommandes />} />
        <Route path="/admin/personnel" element={<AdminPersonnel />} />
        <Route path="/admin/historique" element={<AdminHistorique />} />
        <Route path="/admin/profil" element={<AdminProfil />} />
        
      </Routes>
    </BrowserRouter>
  );
}

export default App;