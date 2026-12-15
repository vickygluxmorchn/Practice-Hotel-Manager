
import {isLoggedIn,logout} from "./services/authService";
import { useEffect, useState } from "react";

import Sidebar from "./components/Sidebar";
import AdminDashboard from "./pages/AdminDashboard";
import KitchenDashboard from "./pages/KitchenDashboard";
import DashboardOverview from "./pages/DashboardOverview";
import StockManagement from "./pages/StockManagement";
import DeliveryPartners from "./pages/DeliveryPartners";
import Settings from "./pages/Settings";
import StaffAccounts from "./pages/StaffAccounts";

import { OrderProvider } from "./context/OrderContext";

import "./App.css";
import "./refresh.css";

export default function App() {
  const [activePage, setActivePage] = useState("orders");

  const [logged]=useState(isLoggedIn);
  const [refreshedAt, setRefreshedAt] = useState(() => new Date());

  // Every 5 seconds the open page reloads its data. Pages listen for "admin:refresh".
  useEffect(() => {
    const pulse = () => {
      window.dispatchEvent(new Event("admin:refresh"));
      setRefreshedAt(new Date());
    };
    const timer = setInterval(pulse, 5000);
    return () => clearInterval(timer);
  }, []);

  // Signed out: go to the separate staff sign-in page.
  if(!logged){
    window.location.replace("/login.html");
    return null;
  }
  return (
    <OrderProvider>
      <div className="app-shell">
        <Sidebar
          activePage={activePage}
          onNavigate={setActivePage}
        />

        <main className="main-content">
<div style={{display:"flex",justifyContent:"flex-end",alignItems:"center",gap:12,margin:"8px 0"}}>
            <span style={{fontSize:13,opacity:.7}}>Auto-refresh every 5 s · updated {refreshedAt.toLocaleTimeString()}</span>
            <button onClick={()=>{window.dispatchEvent(new Event("admin:refresh"));setRefreshedAt(new Date());}}>Refresh</button>
            <button onClick={()=>{logout();window.location.replace("/login.html");}}>Logout</button>
          </div>
          {activePage === "orders" && <AdminDashboard />}
          {activePage === "kitchen" && <KitchenDashboard />}
          {activePage === "overview" && <DashboardOverview />}
          {activePage === "stock" && <StockManagement />}
          {activePage === "delivery" && <DeliveryPartners />}
          {activePage === "staff" && <StaffAccounts />}
          {activePage === "settings" && <Settings />}
        </main>
      </div>
    </OrderProvider>
  );
}
