
import { useMemo, useState } from "react";
import {
  ChefHat,
  Clock3,
  CheckCircle2,
  ClipboardList,
  Flame,
  MapPin,
  RotateCcw,
} from "lucide-react";

import { useOrders } from "../context/OrderContext";

// The kitchen queue follows the server's status, so Accepted, Preparing and Ready always match.
function queueLabel(order) {
  switch (order.backendStatus) {
    case "READY_FOR_PICKUP":
      return "Ready";
    case "PREPARING":
      return "Preparing";
    case "ORDER_ACCEPTED":
      return "Accepted";
    default:
      return order.status;
  }
}

export default function KitchenDashboard() {
  const { orders: liveOrders, updateOrderStatus } = useOrders();
  const orders = useMemo(
    () => liveOrders.map((o) => ({ ...o, status: queueLabel(o) })),
    [liveOrders]
  );

  const [branch, setBranch] = useState("All Branches");
  const [filter, setFilter] = useState("All");

  const branches = useMemo(
    () => [
      ...new Set(
        orders.map((order) => order.branch).filter(Boolean)
      ),
    ],
    [orders]
  );

  const branchOrders = useMemo(
    () =>
      orders.filter(
        (order) =>
          branch === "All Branches" ||
          order.branch === branch
      ),
    [orders, branch]
  );

  const preparingCount = branchOrders.filter(
    (order) => order.status === "Preparing"
  ).length;

  const readyCount = branchOrders.filter(
    (order) => order.status === "Ready"
  ).length;

  const kitchenOrders = useMemo(() => {
    return branchOrders.filter((order) => {
      const isKitchenOrder =
        order.status === "Accepted" || order.status === "Preparing" ||
        order.status === "Ready";

      const matchesFilter =
        filter === "All" || order.status === filter;

      return isKitchenOrder && matchesFilter;
    });
  }, [branchOrders, filter]);

  const handleMarkReady = (orderId) => {
    updateOrderStatus(orderId, "Ready");
  };

  const resetFilters = () => {
    setBranch("All Branches");
    setFilter("All");
  };

  const hasActiveFilters =
    branch !== "All Branches" || filter !== "All";

  return (
    <div className="kitchen-page">
      <div className="kitchen-header">
        <div>
          <p className="eyebrow">
            LUXMOR RESTAURANT / KITCHEN OPERATIONS
          </p>

          <h1>Kitchen Dashboard</h1>

          <p>
            Manage preparation and ready-for-pickup
            orders across branches.
          </p>
        </div>

        <div className="kitchen-header-actions">
          <select
            className="kitchen-select"
            aria-label="Select kitchen branch"
            value={branch}
            onChange={(e) => setBranch(e.target.value)}
          >
            <option value="All Branches">
              All Branches
            </option>

            {branches.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="kitchen-reset"
            onClick={resetFilters}
            disabled={!hasActiveFilters}
          >
            <RotateCcw size={16} />
            Reset Filters
          </button>
        </div>
      </div>

      <div className="kitchen-stats">
        <div className="kitchen-stat">
          <ClipboardList size={23} />
          <span>Kitchen Orders</span>
          <strong>
            {preparingCount + readyCount}
          </strong>
        </div>

        <div className="kitchen-stat">
          <Flame size={23} />
          <span>Preparing</span>
          <strong>{preparingCount}</strong>
        </div>

        <div className="kitchen-stat">
          <CheckCircle2 size={23} />
          <span>Ready for Pickup</span>
          <strong>{readyCount}</strong>
        </div>
      </div>

      <section className="kitchen-content">
        <div className="kitchen-section-header">
          <div>
            <p className="eyebrow">LIVE WORKFLOW</p>
            <h2>Kitchen Order Queue</h2>
          </div>

          <div className="kitchen-tabs">
            {["All", "Accepted", "Preparing", "Ready"].map(
              (status) => (
                <button
                  type="button"
                  key={status}
                  className={
                    filter === status ? "active" : ""
                  }
                  onClick={() => setFilter(status)}
                >
                  {status}
                </button>
              )
            )}
          </div>
        </div>

        <div className="kitchen-grid">
          {kitchenOrders.map((order) => (
            <article
              className="kitchen-order-card"
              key={order.id}
            >
              <div className="kitchen-card-top">
                <div>
                  <span className="kitchen-order-id">
                    {order.id}
                  </span>
                  <p>{order.platform}</p>
                </div>

                <span
                  className={`status-badge status-${order.status.toLowerCase()}`}
                >
                  {order.status}
                </span>
              </div>

              <div className="kitchen-order-meta">
                <span>
                  <MapPin size={15} />
                  {order.branch}
                </span>

                <span>
                  <Clock3 size={15} />
                  {order.time || "Time unavailable"}
                </span>
              </div>

              <div className="kitchen-order-items">
                <h3>{order.customer}</h3>
                <p>{order.items}</p>
              </div>

              <div className="kitchen-card-footer">
                {order.status === "Accepted" ? <button className="kitchen-primary-btn" onClick={()=>updateOrderStatus(order.id,"Preparing")}>Start Preparing</button> : order.status === "Preparing" ? (
                  <button
                    type="button"
                    className="kitchen-primary-btn"
                    onClick={() =>
                      handleMarkReady(order.id)
                    }
                  >
                    <CheckCircle2 size={17} />
                    Mark Ready
                  </button>
                ) : (
                  <div className="kitchen-ready-note">
                    <CheckCircle2 size={17} />
                    Ready for Pickup
                  </div>
                )}
              </div>
            </article>
          ))}

          {kitchenOrders.length === 0 && (
            <div className="kitchen-empty">
              <ChefHat size={35} />
              <h3>No Kitchen Orders</h3>
              <p>
                No orders match the selected filters.
                Accepted orders will appear here.
              </p>
            </div>
          )}
        </div>
      </section>

      <p className="demo-note">
        Live: the kitchen and the admin dashboard share one server and refresh every 5 seconds.
      </p>
    </div>
  );
}
