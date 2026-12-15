
import { useMemo } from "react";

import {
  LayoutDashboard,
  ShoppingBag,
  Wallet,
  ChefHat,
  Truck,
  Clock3,
  Store,
  TrendingUp,
} from "lucide-react";

import { useOrders } from "../context/OrderContext";
import "./DashboardOverview.css";

const formatCurrency = (value) => {
  const amount = Number(
    String(value ?? 0).replace(/[₹,]/g, "")
  );

  return `₹${(
    Number.isFinite(amount) ? amount : 0
  ).toLocaleString("en-IN")}`;
};

const STATUSES = [
  { name: "New", color: "#1c1c1c" },
  { name: "Preparing", color: "#1c1c1c" },
  { name: "Ready", color: "#1c1c1c" },
  { name: "Out for Delivery", color: "#a78bfa" },
  { name: "Delivered", color: "#1c1c1c" },
  { name: "Cancelled", color: "#f87171" },
];

export default function DashboardOverview() {
  const { orders } = useOrders();

  const dashboard = useMemo(() => {
    const countStatus = (status) =>
      orders.filter(
        (order) => order.status === status
      ).length;

    const revenue = orders
      .filter((order) => order.status === "Delivered")
      .reduce((sum, order) => {
        const amount = Number(
          String(order.amount ?? order.total ?? 0)
            .replace(/[₹,]/g, "")
        );

        return sum + (
          Number.isFinite(amount) ? amount : 0
        );
      }, 0);

    const branches = [
      ...new Set(
        orders.map((order) => order.branch).filter(Boolean)
      ),
    ];

    const branchStats = branches.map((branch) => ({
      name: branch,
      orders: orders.filter(
        (order) => order.branch === branch
      ).length,
    }));

    const statusStats = STATUSES.map((status) => ({
      ...status,
      count: countStatus(status.name),
    }));

    return {
      totalOrders: orders.length,
      revenue,
      preparing: countStatus("Preparing"),
      delivered: countStatus("Delivered"),
      branchStats,
      statusStats,
    };
  }, [orders]);

  const maxBranchOrders = Math.max(
    1,
    ...dashboard.branchStats.map(
      (branch) => branch.orders
    )
  );

  const maxStatusOrders = Math.max(
    1,
    ...dashboard.statusStats.map(
      (status) => status.count
    )
  );

  const recentOrders = [...orders]
    .sort(
      (a, b) =>
        (Date.parse(b.createdAt) || 0) -
        (Date.parse(a.createdAt) || 0)
    )
    .slice(0, 5);

  const stats = [
    {
      title: "Total Orders",
      value: dashboard.totalOrders,
      description: "All order statuses",
      icon: ShoppingBag,
      color: "#d4af70",
    },
    {
      title: "Delivered Revenue",
      value: formatCurrency(dashboard.revenue),
      description: "Delivered orders only",
      icon: Wallet,
      color: "#4ade80",
    },
    {
      title: "Preparing",
      value: dashboard.preparing,
      description: "Currently in kitchen",
      icon: ChefHat,
      color: "#f59e0b",
    },
    {
      title: "Delivered",
      value: dashboard.delivered,
      description: "Completed deliveries",
      icon: Truck,
      color: "#60a5fa",
    },
  ];

  return (
    <div className="overview-page kingdom-overview">

      {/* PAGE HEADER */}

      <header className="overview-header">

        <div>
          <p className="eyebrow">
            LUXMOR RESTAURANT / COMMAND CENTER
          </p>

          <h1>Dashboard Overview</h1>

          <p className="overview-description">
            Business performance and operations
            across all branches.
          </p>
        </div>

        <div className="overview-demo">
          <span className="overview-live-dot" />
          <LayoutDashboard size={17} />
          Live Demo Data
        </div>

      </header>

      {/* STATISTICS */}

      <section className="overview-stats">

        {stats.map(
          ({ title, value, description, icon: Icon, color }) => (
            <div
              className="overview-stat-card"
              key={title}
              style={{ "--card-accent": color }}
            >
              <div className="overview-stat-top">

                <span>{title}</span>

                <div className="overview-stat-icon">
                  <Icon size={22} />
                </div>

              </div>

              <strong>{value}</strong>

              <small>{description}</small>

              <div className="overview-card-line" />

            </div>
          )
        )}

      </section>

      {/* ANALYTICS */}

      <section className="overview-grid">

        <div className="overview-panel">

          <div className="overview-panel-heading">

            <div>
              <p className="eyebrow">ANALYTICS</p>
              <h2>Orders by Status</h2>
            </div>

            <div className="overview-panel-icon">
              <TrendingUp size={21} />
            </div>

          </div>

          <div className="overview-chart">

            {dashboard.statusStats.map((item) => (
              <div
                className="overview-bar-row"
                key={item.name}
              >
                <span>{item.name}</span>

                <div className="overview-bar-track">

                  <div
                    className="overview-bar"
                    style={{
                      width: `${
                        (item.count / maxStatusOrders) * 100
                      }%`,
                      background: item.color,
                    }}
                  />

                </div>

                <strong>{item.count}</strong>

              </div>
            ))}

          </div>

        </div>

        {/* BRANCH PERFORMANCE */}

        <div className="overview-panel">

          <div className="overview-panel-heading">

            <div>
              <p className="eyebrow">BRANCHES</p>
              <h2>Branch Performance</h2>
            </div>

            <div className="overview-panel-icon">
              <Store size={21} />
            </div>

          </div>

          <div className="overview-chart">

            {dashboard.branchStats.length === 0 ? (
              <p className="overview-empty">
                No branch data available.
              </p>
            ) : (
              dashboard.branchStats.map((branch) => (
                <div
                  className="overview-branch-item"
                  key={branch.name}
                >

                  <div className="overview-branch-top">

                    <div className="overview-branch-name">
                      <Store size={18} />
                      <span>{branch.name}</span>
                    </div>

                    <strong>
                      {branch.orders} Orders
                    </strong>

                  </div>

                  <div className="overview-bar-track">

                    <div
                      className="overview-bar branch-bar"
                      style={{
                        width: `${
                          (branch.orders / maxBranchOrders)
                          * 100
                        }%`,
                      }}
                    />

                  </div>

                </div>
              ))
            )}

          </div>

        </div>

      </section>

      {/* RECENT ORDERS */}

      <section className="overview-panel overview-recent">

        <div className="overview-panel-heading">

          <div>
            <p className="eyebrow">ACTIVITY</p>
            <h2>Recent Orders</h2>
          </div>

          <div className="overview-panel-icon">
            <Clock3 size={21} />
          </div>

        </div>

        <div className="overview-table-wrapper">

          <table className="overview-table">

            <thead>
              <tr>
                <th>Order ID</th>
                <th>Customer</th>
                <th>Branch</th>
                <th>Channel</th>
                <th>Amount</th>
                <th>Status</th>
              </tr>
            </thead>

            <tbody>

              {recentOrders.map((order) => (
                <tr key={order.id}>

                  <td className="overview-order-id">
                    {order.id}
                  </td>

                  <td>{order.customer}</td>

                  <td>{order.branch}</td>

                  <td>{order.platform}</td>

                  <td className="overview-amount">
                    {formatCurrency(
                      order.amount ?? order.total
                    )}
                  </td>

                  <td>
                    <span
                      className={`overview-status ${
                        (order.status || "unknown")
                          .toLowerCase()
                          .replace(/\s+/g, "-")
                      }`}
                    >
                      <span className="overview-status-dot" />
                      {order.status || "Unknown"}
                    </span>
                  </td>

                </tr>
              ))}

              {recentOrders.length === 0 && (
                <tr>
                  <td colSpan={6} className="overview-empty">
                    No orders available.
                  </td>
                </tr>
              )}

            </tbody>

          </table>

        </div>

      </section>

      <p className="overview-footer-note">
        Demo dashboard — analytics are calculated
        from locally stored order data.
      </p>

    </div>
  );
}
