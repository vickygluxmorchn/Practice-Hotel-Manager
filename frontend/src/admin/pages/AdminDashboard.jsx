import { useEffect, useMemo, useState } from "react";

import {
  ShoppingBag,
  Wallet,
  ChefHat,
  Truck,
  Search,
  SlidersHorizontal,
  RotateCcw,
  Plus,
  Minus,
  X,
} from "lucide-react";
import { listLuxMenu } from "../services/menuApi";

import Header from "../components/Header";
import OrderTable from "../components/OrderTable";
import OrderDetails from "../components/OrderDetails";
import { useOrders } from "../context/OrderContext";
import { list } from "../services/api";

const STATUSES = [
  "New",
  "Accepted",
  "Preparing",
  "Ready",
  "Rider Assigned",
  "Picked Up",
  "Out for Delivery",
  "Delivered",
  "Cancelled",
];

const formatAmount = (value) => {
  const amount = Number(
    String(value ?? 0).replace(/[₹,]/g, "")
  );

  return Number.isFinite(amount) ? amount : 0;
};

// ==================================
// CREATE ORDER COMPONENT
// ==================================

function CreateOrder({ onClose, onCreate }) {
  const { branches, updating } = useOrders();

  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [customer, setCustomer] = useState("");
  const [branch, setBranch] = useState("");
  const [platform, setPlatform] = useState("LUX_CAFE");

  const [cart, setCart] = useState({});
  const [menuItems, setMenuItems] = useState([]);
  const [menuSearch, setMenuSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [menuError, setMenuError] = useState("");
  const [orderError, setOrderError] = useState("");

  // GET available menu items from MySQL

  useEffect(() => {
    let active = true;

    const fetchMenu = async () => {
      setLoading(true);
      setMenuError("");

      try {
        const data = await listLuxMenu();

        const availableItems = data
          .filter((item) => item.available)
          .map((item) => ({
            ...item,
            price: Number(item.price),
          }))
          .filter(
            (item) =>
              Number.isFinite(item.price) &&
              item.price >= 1
          );

        if (active) {
          setMenuItems(availableItems);
        }
      } catch (err) {
        if (active) {
          setMenuError(
            err.message || "Unable to load menu items."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    fetchMenu();

    return () => {
      active = false;
    };
  }, []);

  // Search menu items

  const filteredMenu = useMemo(() => {
    const keyword = menuSearch.trim().toLowerCase();

    return menuItems.filter(
      (item) =>
        item.name.toLowerCase().includes(keyword) ||
        item.category.toLowerCase().includes(keyword)
    );
  }, [menuItems, menuSearch]);

  // Increase quantity

  const addItem = (id) => {
    setCart((previous) => ({
      ...previous,
      [id]: (previous[id] || 0) + 1,
    }));
  };

  // Decrease quantity

  const removeItem = (id) => {
    setCart((previous) => ({
      ...previous,
      [id]: Math.max(0, (previous[id] || 0) - 1),
    }));
  };

  // Selected food items

  const selectedItems = menuItems.filter(
    (item) => (cart[item.id] || 0) > 0
  );

  // Calculate total in paise

  const totalPaise = selectedItems.reduce(
    (sum, item) =>
      sum + Math.round(item.price * 100) * cart[item.id],
    0
  );

  const total = totalPaise / 100;

  const totalQuantity = selectedItems.reduce(
    (sum, item) => sum + cart[item.id],
    0
  );

  const busy = submitting || updating;

  const closeModal = () => {
    if (!busy) {
      onClose();
    }
  };

  // Create order

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (busy || loading || menuError) return;

    setOrderError("");

    if (!customer.trim()) {
      setOrderError("Please enter customer name.");
      return;
    }

    if (!phone.trim()) {
      setOrderError("Please enter phone number.");
      return;
    }

    if (!address.trim()) {
      setOrderError("Please enter delivery address.");
      return;
    }

    if (!branch) {
      setOrderError("Please select a branch.");
      return;
    }

    if (selectedItems.length === 0) {
      setOrderError("Please select at least one menu item.");
      return;
    }

    const payload = {
      customer_name: customer.trim(),
      customer_phone: phone.trim(),
      delivery_address: address.trim(),
      branch: Number(branch),
      platform: platform,
      platform_order_id: crypto.randomUUID(),
      total_amount: total.toFixed(2),

      items: selectedItems.map((item) => ({
        item_name: item.name,
        quantity: cart[item.id],
        unit_price: item.price.toFixed(2),
      })),
    };

    setSubmitting(true);

    try {
      const result = await onCreate(payload);

      if (!result) {
        setOrderError(
          "Unable to create order. Check backend connection."
        );
      }
    } catch (err) {
      setOrderError(
        err.message || "Order creation failed."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="create-order-overlay"
      onClick={closeModal}
    >
      <div
        className="create-order-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-order-title"
        onClick={(event) => event.stopPropagation()}
      >
        {/* HEADER */}

        <div className="create-order-header">
          <div>
            <p className="eyebrow">
              LUXMOR RESTAURANT / NEW ORDER
            </p>

            <h2 id="create-order-title">
              Create New Order
            </h2>
          </div>

          <button
            type="button"
            className="create-order-close"
            onClick={closeModal}
            disabled={busy}
            aria-label="Close"
          >
            <X size={22} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>

          {/* CUSTOMER DETAILS */}

          <div className="create-order-fields">

            <label>
              Customer Name

              <input
                type="text"
                required
                autoFocus
                disabled={busy}
                placeholder="Enter customer name"
                value={customer}
                onChange={(event) =>
                  setCustomer(event.target.value)
                }
              />
            </label>

            <label>
              Phone

              <input
                type="tel"
                required
                maxLength={15}
                disabled={busy}
                placeholder="Enter phone number"
                value={phone}
                onChange={(event) =>
                  setPhone(event.target.value)
                }
              />
            </label>

            <label>
              Address

              <input
                type="text"
                required
                disabled={busy}
                placeholder="Enter delivery address"
                value={address}
                onChange={(event) =>
                  setAddress(event.target.value)
                }
              />
            </label>

            <label>
              Branch

              <select
                required
                disabled={busy}
                value={branch}
                onChange={(event) =>
                  setBranch(event.target.value)
                }
              >
                <option value="">
                  Select branch
                </option>

                {branches
                  .filter((b) => b.is_active !== false)
                  .map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
              </select>
            </label>

            <label>
              Order Platform

              <select
                disabled={busy}
                value={platform}
                onChange={(event) =>
                  setPlatform(event.target.value)
                }
              >
                <option value="LUX_CAFE">
                  LUXMOR RESTAURANT Direct
                </option>

                <option value="SWIGGY">
                  Swiggy
                </option>

                <option value="ZOMATO">
                  Zomato
                </option>
              </select>
            </label>

          </div>

          {/* LIVE MENU ITEMS */}

          <div className="create-order-menu">

            <h3>Select Menu Items</h3>

            <p
              style={{
                color: "#a9a298",
                fontSize: "12px",
                marginBottom: "12px",
              }}
            >
              Available items from Menu Management
            </p>

            <div
              className="order-search"
              style={{ marginBottom: "15px" }}
            >
              <Search size={18} />

              <input
                type="search"
                placeholder="Search food items..."
                value={menuSearch}
                onChange={(event) =>
                  setMenuSearch(event.target.value)
                }
              />
            </div>

            {loading && (
              <p>Loading menu items...</p>
            )}

            {menuError && (
              <p
                role="alert"
                style={{ color: "#b91c1c" }}
              >
                {menuError}
              </p>
            )}

            {!loading &&
              !menuError &&
              filteredMenu.length === 0 && (
                <p
                  style={{
                    color: "#a9a298",
                    padding: "15px",
                  }}
                >
                  {menuItems.length === 0
                    ? "No available food items. Add items in Menu Management."
                    : "No matching food items."}
                </p>
              )}

            {!loading &&
              !menuError &&
              filteredMenu.map((item) => (
                <div
                  className="create-order-item"
                  key={item.id}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "12px",
                    }}
                  >
                    {item.image && (
                      <img
                        src={item.image}
                        alt={item.name}
                        loading="lazy"
                        style={{
                          width: "58px",
                          height: "58px",
                          objectFit: "cover",
                          borderRadius: "8px",
                        }}
                        onError={(event) => {
                          event.currentTarget.style.display =
                            "none";
                        }}
                      />
                    )}

                    <div>
                      <strong>{item.name}</strong>

                      <p>
                        {item.category} • {item.type}
                      </p>

                      <p>
                        ₹{item.price.toLocaleString("en-IN")}
                      </p>
                    </div>
                  </div>

                  <div className="create-order-quantity">

                    <button
                      type="button"
                      disabled={busy || !cart[item.id]}
                      aria-label={`Remove ${item.name}`}
                      onClick={() => removeItem(item.id)}
                    >
                      <Minus size={16} />
                    </button>

                    <span>
                      {cart[item.id] || 0}
                    </span>

                    <button
                      type="button"
                      disabled={busy}
                      aria-label={`Add ${item.name}`}
                      onClick={() => addItem(item.id)}
                    >
                      <Plus size={16} />
                    </button>

                  </div>
                </div>
              ))}

          </div>

          {/* ORDER TOTAL */}

          <div className="create-order-summary">

            <div>
              <p>Total Items: {totalQuantity}</p>

              <span>Order Status: New</span>
            </div>

            <div>
              <p>Total Amount</p>

              <h2>
                ₹{total.toLocaleString("en-IN", {
                  maximumFractionDigits: 2,
                })}
              </h2>
            </div>

          </div>

          {orderError && (
            <p
              role="alert"
              style={{
                color: "#b91c1c",
                padding: "12px",
              }}
            >
              {orderError}
            </p>
          )}

          {/* FORM BUTTONS */}

          <div className="create-order-footer">

            <button
              type="button"
              className="create-order-cancel"
              disabled={busy}
              onClick={closeModal}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="new-order-btn"
              disabled={
                busy ||
                loading ||
                Boolean(menuError) ||
                !customer.trim() ||
                !phone.trim() ||
                !address.trim() ||
                !branch ||
                total === 0
              }
            >
              <ShoppingBag size={18} />

              {busy
                ? "Creating Order..."
                : "Create Order"}
            </button>

          </div>

        </form>
      </div>
    </div>
  );
}

// ==================================
// ADMIN DASHBOARD
// ==================================

export default function AdminDashboard() {
  const {
    orders,
    updateOrderStatus,
    createOrder,
    error,
  } = useOrders();

  const [search, setSearch] = useState("");
  const [branch, setBranch] = useState("All Branches");
  const [platform, setPlatform] = useState("All Channels");
  const [status, setStatus] = useState("All Statuses");

  const [selectedOrderId, setSelectedOrderId] =
    useState(null);

  const [createOrderOpen, setCreateOrderOpen] =
    useState(false);

  const [successMessage, setSuccessMessage] =
    useState("");

  // Branch filters

  const branches = useMemo(
    () => [
      ...new Set(
        orders
          .map((order) => order.branch)
          .filter(Boolean)
      ),
    ],
    [orders]
  );

  // Platform filters

  const platforms = useMemo(
    () => [
      ...new Set(
        orders
          .map((order) => order.platform)
          .filter(Boolean)
      ),
    ],
    [orders]
  );

  // Filter orders by branch

  const branchOrders = useMemo(
    () =>
      orders.filter(
        (order) =>
          branch === "All Branches" ||
          order.branch === branch
      ),
    [orders, branch]
  );

  // Search and filter orders

  const filteredOrders = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return branchOrders.filter((order) => {
      const searchableValues = [
        order.id,
        order.orderId,
        order.customer,
        JSON.stringify(order.items ?? []),
        order.branch,
        order.platform,
      ];

      const matchesSearch =
        !keyword ||
        searchableValues.some((value) =>
          String(value ?? "")
            .toLowerCase()
            .includes(keyword)
        );

      const matchesPlatform =
        platform === "All Channels" ||
        order.platform === platform;

      const matchesStatus =
        status === "All Statuses" ||
        order.status === status;

      return (
        matchesSearch &&
        matchesPlatform &&
        matchesStatus
      );
    });
  }, [branchOrders, search, platform, status]);

  // Dashboard statistics

  const stats = useMemo(() => {
    const totalValue = branchOrders.reduce(
      (total, order) =>
        total +
        formatAmount(order.amount ?? order.total),
      0
    );

    const preparingCount = branchOrders.filter(
      (order) => order.status === "Preparing"
    ).length;

    const deliveredCount = branchOrders.filter(
      (order) => order.status === "Delivered"
    ).length;

    return [
      {
        title: "Total Orders",
        value: branchOrders.length,
        icon: ShoppingBag,
      },
      {
        title: "Order Value",
        value: `₹${totalValue.toLocaleString("en-IN")}`,
        icon: Wallet,
      },
      {
        title: "Preparing",
        value: preparingCount,
        icon: ChefHat,
      },
      {
        title: "Delivered",
        value: deliveredCount,
        icon: Truck,
      },
    ];
  }, [branchOrders]);

  // Selected order details

  const selectedOrder = orders.find(
    (order) =>
      String(order.id) === String(selectedOrderId)
  );

  // Reset filters

  const resetFilters = () => {
    setSearch("");
    setBranch("All Branches");
    setPlatform("All Channels");
    setStatus("All Statuses");
  };

  const hasActiveFilters =
    search.trim() !== "" ||
    branch !== "All Branches" ||
    platform !== "All Channels" ||
    status !== "All Statuses";

  // Create new order

  const handleCreateOrder = async (data) => {
    if (typeof createOrder !== "function") {
      throw new Error(
        "Please check createOrder in OrderContext.jsx"
      );
    }

    const newOrder = await createOrder(data);

    if (!newOrder) {
      return false;
    }

    resetFilters();
    setCreateOrderOpen(false);

    setSuccessMessage(
      "Order created successfully!"
    );

    return true;
  };

  return (
    <div className="admin-dashboard">

      {/* HEADER */}

      <Header />

      {/* DASHBOARD HEADING */}

      <div className="dashboard-heading">

        <div>
          <p className="eyebrow">
            LUXMOR RESTAURANT / COMMAND CENTER
          </p>

          <h1>Order Management</h1>

          <p>
            Manage orders from every branch and channel.
          </p>
        </div>

        <button
          type="button"
          className="new-order-btn"
          onClick={() => {
            setSuccessMessage("");
            setCreateOrderOpen(true);
          }}
        >
          <Plus size={19} />
          New Order
        </button>

      </div>

      {/* ERROR MESSAGE */}

      {error && (
        <p
          role="alert"
          style={{
            color: "#b91c1c",
            padding: "12px",
          }}
        >
          {error}
        </p>
      )}

      {/* SUCCESS MESSAGE */}

      {successMessage && (
        <div
          className="order-success-message"
          role="status"
        >
          <span>{successMessage}</span>

          <button
            type="button"
            aria-label="Dismiss message"
            onClick={() => setSuccessMessage("")}
          >
            <X size={18} />
          </button>
        </div>
      )}

      {/* DASHBOARD STATISTICS */}

      <div className="stats-grid">

        {stats.map(({ title, value, icon: Icon }) => (
          <div className="stat-card" key={title}>

            <div className="stat-card-top">
              <span>{title}</span>
              <Icon size={22} />
            </div>

            <h2>{value}</h2>

            <p>Based on selected branch</p>

          </div>
        ))}

      </div>

      {/* ORDER MANAGEMENT SECTION */}

      <section className="orders-section">

        <div className="orders-section-header">

          <div>
            <p className="eyebrow">
              OPERATIONS
            </p>

            <h2>Unified Order Queue</h2>

            <p>
              Luxmor Restaurant Direct, Swiggy and Zomato
              orders in one place.
            </p>
          </div>

          <span className="orders-count">
            {filteredOrders.length} Orders
          </span>

        </div>

        {/* SEARCH AND FILTERS */}

        <div className="orders-toolbar">

          <div className="order-search">
            <Search size={19} />

            <input
              type="search"
              aria-label="Search orders"
              placeholder="Search orders or customers..."
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
            />
          </div>

          <div className="filter-label">
            <SlidersHorizontal size={18} />
            <span>Filters</span>
          </div>

          {/* BRANCH FILTER */}

          <select
            aria-label="Filter by branch"
            value={branch}
            onChange={(event) =>
              setBranch(event.target.value)
            }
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

          {/* PLATFORM FILTER */}

          <select
            aria-label="Filter by channel"
            value={platform}
            onChange={(event) =>
              setPlatform(event.target.value)
            }
          >
            <option value="All Channels">
              All Channels
            </option>

            {platforms.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>

          {/* STATUS FILTER */}

          <select
            aria-label="Filter by status"
            value={status}
            onChange={(event) =>
              setStatus(event.target.value)
            }
          >
            <option value="All Statuses">
              All Statuses
            </option>

            {STATUSES.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>

          {/* RESET BUTTON */}

          <button
            type="button"
            className="reset-filters-btn"
            onClick={resetFilters}
            disabled={!hasActiveFilters}
          >
            <RotateCcw size={16} />
            Reset
          </button>

        </div>

        {/* ORDER TABLE */}

        <div className="order-table-container">

          <OrderTable
            orders={filteredOrders}
            onViewOrder={setSelectedOrderId}
          />

        </div>

      </section>

      {/* DATABASE STATUS */}

      <p className="demo-note">
        Orders and menu items are loaded from Django.
        External order services are not connected.
      </p>

      {/* ORDER DETAILS MODAL */}

      {selectedOrder && (
        <OrderDetails
          order={selectedOrder}
          onClose={() => setSelectedOrderId(null)}
          onStatusChange={updateOrderStatus}
        />
      )}

      {/* CREATE NEW ORDER MODAL */}

      {createOrderOpen && (
        <CreateOrder
          onClose={() => setCreateOrderOpen(false)}
          onCreate={handleCreateOrder}
        />
      )}

    </div>
  );
}