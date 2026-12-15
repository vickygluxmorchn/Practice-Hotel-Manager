import { KeyRound } from "lucide-react";

import {
  Coffee,
  ShoppingBag,
  ChefHat,
  LayoutDashboard,
  UtensilsCrossed,
  Boxes,
  Bike,
  Settings,
  ChevronRight,
  MapPin,
} from "lucide-react";

const menuItems = [
  {
    id: "overview",
    name: "Dashboard",
    icon: LayoutDashboard,
  },
  {
    id: "orders",
    name: "Order Management",
    icon: ShoppingBag,
  },
  {
    id: "kitchen",
    name: "Kitchen Operations",
    icon: ChefHat,
  },
  {
    id: "stock",
    name: "Stock Management",
    icon: Boxes,
  },
  {
    id: "delivery",
    name: "Delivery Partners",
    icon: Bike,
  },
  {
    id: "staff",
    name: "Staff Accounts",
    icon: KeyRound,
  },
  {
    id: "settings",
    name: "Settings",
    icon: Settings,
  },
];

export default function Sidebar({
  activePage,
  onNavigate,
}) {
  return (
    <aside className="sidebar lux-sidebar">

      <div className="lux-brand">

        <div className="lux-brand-icon">
          <Coffee size={36} strokeWidth={1.5} />
        </div>

        <h2>LUXMOR RESTAURANT</h2>

        <p>OPERATIONS SUITE</p>

        <div className="lux-brand-line" />

      </div>

      <div className="lux-navigation">

        <p className="lux-menu-label">
          WORKSPACE
        </p>

        <nav
          className="lux-menu"
          aria-label="Main navigation"
        >
          {menuItems.map(({ id, name, icon: Icon }) => {
            const isActive = activePage === id;

            return (
              <button
                key={id}
                type="button"
                className={`lux-nav-item ${
                  isActive ? "active" : ""
                }`}
                aria-label={name}
                title={name}
                aria-current={
                  isActive ? "page" : undefined
                }
                onClick={() => onNavigate?.(id)}
              >
                <Icon
                  size={21}
                  strokeWidth={1.7}
                  aria-hidden="true"
                />

                <span>{name}</span>

                {isActive && (
                  <ChevronRight
                    size={16}
                    className="lux-nav-arrow"
                    aria-hidden="true"
                  />
                )}

              </button>
            );
          })}
        </nav>

      </div>

      <div className="lux-sidebar-bottom">

        <div className="lux-cafe-card">

          <div className="lux-cafe-card-image" />

          <div className="lux-cafe-card-content">

            <h3>LUXMOR RESTAURANT</h3>

            <p>Multi-Branch Operations</p>

            <div className="lux-online-status">
              <span className="lux-online-dot" />
              API workspace
            </div>

          </div>
        </div>

        <div className="lux-branch">
          <MapPin size={16} />
          <span>Chennai Branch</span>
        </div>

        <p className="lux-footer-text">
          Luxury in every detail
        </p>

      </div>

    </aside>
  );
}
