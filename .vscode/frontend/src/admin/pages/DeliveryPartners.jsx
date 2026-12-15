import { useEffect, useState, useRef } from "react";

import {
  Bike,
  Users,
  Truck,
  PackageCheck,
  RefreshCw,
  Plus,
  Building2,
  UserRoundPlus,
  ClipboardList,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

import { api, list } from "../services/api";
import { useOrders } from "../context/OrderContext";
import "./DeliveryPartners.css";

const initialPartner = {
  company_name: "",
  phone: "",
  vehicle_number: "",
  branch_id: "",
  username: "",
  password: "",
};

const PASSWORD_CHARS = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";

function generatePassword(length = 12) {
  const bytes = new Uint32Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => PASSWORD_CHARS[b % PASSWORD_CHARS.length]).join("");
}

function suggestUsername(companyName) {
  const base = companyName.toLowerCase().replace(/[^a-z0-9]+/g, ".").replace(/^\.+|\.+$/g, "");
  return base ? `${base.slice(0, 24)}.${Math.floor(100 + Math.random() * 900)}` : "";
}


import StaffNotices from '../components/StaffNotices';
import '../components/StaffNotices.css';

export default function DeliveryPartners() {

  const { orders, branches, fetchOrders } = useOrders();

  const [partners, setPartners] = useState([]);
  const [partnerSearch, setPartnerSearch] = useState("");
  const [partnerStatusFilter, setPartnerStatusFilter] = useState("all");
  const [riders, setRiders] = useState([]);
  const [assignments, setAssignments] = useState([]);

  const [partner, setPartner] = useState(initialPartner);
  async function removeRider(r) {
    if (!window.confirm(`Remove ${r.name}? They will no longer be available for deliveries.`)) return;
    try {
      await api(`riders/${r.id}/`, "DELETE");
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  // Reload the partner list every 5 seconds, and when the page-wide refresh fires.
  useEffect(() => {
    const tick = () => load();
    const timer = setInterval(tick, 5000);
    window.addEventListener("admin:refresh", tick);
    return () => {
      clearInterval(timer);
      window.removeEventListener("admin:refresh", tick);
    };
  }, []);

  async function deletePartner(p) {
    if (!window.confirm(`Delete ${p.company_name || "this partner"}? Their login is switched off. Their delivery history is kept.`)) return;
    try {
      await api(`partners/${p.id}/`, "DELETE");
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  const [oid, setOid] = useState("");
  const [rid, setRid] = useState("");

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const actionLock = useRef(false);

  const isBusy = loading || busy;

  // LOAD BACKEND DATA

  async function load() {

    const [partnerData, riderData, assignmentData] =
      await Promise.all([
        list("partners/"),
        list("riders/"),
        list("assignments/"),
      ]);

    setPartners(partnerData);
    setRiders(riderData);
    setAssignments(assignmentData);
  }

  useEffect(() => {

    load()
      .catch((err) => {
        setError(err.message);
      })
      .finally(() => {
        setLoading(false);
      });

  }, []);

  // REFRESH DASHBOARD

  async function refreshData() {

    const [, orderResult] = await Promise.all([
      load(),
      fetchOrders(),
    ]);

    if (orderResult === false) {
      throw new Error("Unable to refresh orders.");
    }
  }

  // COMMON API HANDLER

  async function run(fn, message) {

    if (actionLock.current || loading) return;

    actionLock.current = true;

    setBusy(true);
    setError("");
    setSuccess("");

    try {

      await fn();

      setSuccess(message);

      try {
        await refreshData();
      } catch {
        setError(
          "Action completed, but dashboard refresh failed."
        );
      }

    } catch (err) {

      setError(
        err.message || "Something went wrong."
      );

    } finally {

      actionLock.current = false;
      setBusy(false);
    }
  }

  async function refreshDashboard() {

    if (actionLock.current || loading) return;

    actionLock.current = true;

    setBusy(true);
    setError("");
    setSuccess("");

    try {

      await refreshData();
      setSuccess("Dashboard refreshed.");

    } catch (err) {

      setError(err.message);

    } finally {

      actionLock.current = false;
      setBusy(false);
    }
  }

  // Partner table search and status filters (client-side over the latest API response).
  const filteredPartners = partners.filter((p) => {
    const term = partnerSearch.trim().toLowerCase();
    const matchesSearch = !term || [
      p.company_name, p.phone, String(p.id), p.username,
    ].some((value) => String(value || "").toLowerCase().includes(term));
    const matchesStatus = partnerStatusFilter === "all"
      || (partnerStatusFilter === "active" && p.is_active)
      || (partnerStatusFilter === "inactive" && !p.is_active);
    return matchesSearch && matchesStatus;
  });

  // ACTIVE DELIVERY PARTNERS

  const activePartners = partners.filter(
    (p) => p.is_active
  );

  // ACTIVE ASSIGNMENTS

  const activeAssignments = assignments.filter(
    (a) => a.is_active
  );

  // COMPLETED DELIVERIES

  const completedAssignments = assignments.filter(
    (a) => !a.is_active && a.completed_at
  );

  // AVAILABLE RIDERS

  const availableRiders = riders.filter(
    (r) =>
      r.status === "AVAILABLE" &&
      r.is_active &&
      activePartners.some(
        (p) =>
          String(p.id) ===
          String(r.delivery_partner)
      ) &&
      !activeAssignments.some(
        (a) =>
          String(a.rider) === String(r.id)
      )
  );

  // READY ORDERS

  const readyOrders = orders.filter(
    (o) =>
      o.status === "Ready" &&
      !activeAssignments.some(
        (a) =>
          String(a.order_id) === String(o.id)
      )
  );

  const selectedOrder = readyOrders.find(
    (o) => String(o.id) === String(oid)
  );

  const eligibleRiders = availableRiders.filter(
    (r) =>
      String(r.branch) ===
      String(selectedOrder?.branchId)
  );

  // CREATE DELIVERY PARTNER

  // One step: company, phone, login username and password create the partner and its login.
  function createPartner(e) {

    e.preventDefault();

    const company = partner.company_name.trim();
    const phone = partner.phone.replace(/\D/g, "");
    const username = partner.username.trim();

    if (!company) {
      setError("Enter the partner company name.");
      return;
    }
    if (!/^[6-9]\d{9}$/.test(phone)) {
      setError("Enter a valid 10-digit mobile number.");
      return;
    }
    if (!/^[\w.-]{3,150}$/.test(username)) {
      setError("Username needs 3 or more letters, numbers, dots, dashes or underscores.");
      return;
    }
    if (partner.password.length < 8) {
      setError("Password needs at least 8 characters.");
      return;
    }

    run(async () => {

      await api("partners/", "POST", {
        company_name: company,
        phone,
        username,
        password: partner.password,
        vehicle_number: partner.vehicle_number.trim(),
        branch_id: partner.branch_id ? Number(partner.branch_id) : null,
      });

      setPartner(initialPartner);

    }, `Partner added. Login username: ${username}`);
  }


  // ASSIGN RIDER

  function assignRider(e) {

    e.preventDefault();

    if (!selectedOrder) {
      setError("Please select a ready order.");
      return;
    }

    if (!eligibleRiders.length) {
      setError("No eligible riders available.");
      return;
    }

    if (
      rid &&
      !eligibleRiders.some(
        (r) => String(r.id) === String(rid)
      )
    ) {
      setError("Selected rider is no longer available.");
      return;
    }

    run(async () => {

      const payload = {
        order_id: Number(oid),
        auto_assign: !rid,
      };

      if (rid) {
        payload.rider_id = Number(rid);
      }

      await api(
        "assignments/assign/",
        "POST",
        payload
      );

      setOid("");
      setRid("");

    }, "Rider assigned successfully.");
  }

  // UPDATE DELIVERY STATUS

  function updateDelivery(id, endpoint) {

    run(
      () =>
        api(
          `assignments/${id}/${endpoint}/`,
          "POST",
          {}
        ),
      endpoint === "complete"
        ? "Order delivered successfully."
        : "Delivery status updated successfully."
    );
  }

  // UPDATE RIDER AVAILABILITY

  function updateAvailability(rider) {

    const newStatus =
      rider.status === "AVAILABLE"
        ? "OFFLINE"
        : "AVAILABLE";

    run(
      () =>
        api(
          `riders/${rider.id}/update_availability/`,
          "POST",
          {
            status: newStatus,
          }
        ),
      "Rider availability updated."
    );
  }

  // DASHBOARD STATISTICS

  const stats = [
    {
      title: "Total Riders",
      value: riders.length,
      icon: Bike,
    },
    {
      title: "Available Riders",
      value: availableRiders.length,
      icon: Users,
    },
    {
      title: "Active Deliveries",
      value: activeAssignments.length,
      icon: Truck,
    },
    {
      title: "Completed Deliveries",
      value: completedAssignments.length,
      icon: PackageCheck,
    },
  ];

  const deliveryActions = {
    "Rider Assigned": {
      endpoint: "pickup",
      label: "Mark Picked Up",
    },
    "Picked Up": {
      endpoint: "out_for_delivery",
      label: "Out for Delivery",
    },
    "Out for Delivery": {
      endpoint: "complete",
      label: "Complete Delivery",
    },
  };

  return (
    <>
      <StaffNotices />

      {error && (
        <p className="kd-error" role="alert">{error}</p>
      )}

    <section className="kc-delivery">

      {/* HEADER */}

      <header className="kd-header">

        <div>

          <span className="kd-eyebrow">
            LUXMOR RESTAURANT / DELIVERY OPERATIONS
          </span>

          <h1>Delivery Management</h1>

          <p>
            Manage delivery partners, riders and
            order assignments.
          </p>

        </div>



      </header>

      {/* ERROR MESSAGE */}

      {error && (

        <div
          className="kd-message kd-error"
          role="alert"
        >
          <AlertCircle size={18} />
          {error}
        </div>

      )}

      {/* SUCCESS MESSAGE */}

      {success && (

        <div
          className="kd-message kd-success"
          role="status"
        >
          <CheckCircle2 size={18} />
          {success}
        </div>

      )}

      {/* STATISTICS */}

      <div className="kd-stats">

        {stats.map(({ title, value, icon: Icon }) => (

          <article
            className="kd-stat-card"
            key={title}
          >

            <div className="kd-stat-icon">
              <Icon size={23} />
            </div>

            <span>{title}</span>

            <strong>
              {loading ? "—" : value}
            </strong>

          </article>

        ))}

      </div>

      {/* CREATE FORMS */}

      <div className="kd-form-grid">

        {/* CREATE DELIVERY PARTNER */}

        <article className="kd-panel">

          <div className="kd-panel-heading">

            <Building2 size={22} />

            <div>
              <h2>Create Delivery Partner</h2>
              <p>Register a delivery company.</p>
            </div>

          </div>

          <form onSubmit={createPartner}>

            <fieldset disabled={isBusy}>

              <label>

                Company name

                <input
                  type="text"
                  required
                  maxLength={200}
                  placeholder="e.g. Speedy Wheels"
                  value={partner.company_name}
                  onChange={(e) => {
                    const company = e.target.value;
                    setPartner((p) => ({
                      ...p,
                      company_name: company,
                      username: p.username || suggestUsername(company),
                    }));
                  }}
                />

              </label>

              <label>

                Mobile number

                <input
                  type="tel"
                  inputMode="numeric"
                  required
                  maxLength={15}
                  placeholder="10-digit mobile number"
                  value={partner.phone}
                  onChange={(e) =>
                    setPartner({ ...partner, phone: e.target.value })
                  }
                />

              </label>

              <label>

                Branch

                <select
                  required
                  value={partner.branch_id}
                  onChange={(e) =>
                    setPartner({ ...partner, branch_id: e.target.value })
                  }
                >
                  <option value="">Choose a city</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>

              </label>

              <label>

                Bike / vehicle number

                <input
                  type="text"
                  maxLength={20}
                  placeholder="e.g. TN 39 AB 1234"
                  value={partner.vehicle_number}
                  onChange={(e) =>
                    setPartner({ ...partner, vehicle_number: e.target.value })
                  }
                />

              </label>

              <label>

                Login username

                <input
                  type="text"
                  required
                  maxLength={150}
                  autoComplete="off"
                  placeholder="Used to sign in"
                  value={partner.username}
                  onChange={(e) =>
                    setPartner({ ...partner, username: e.target.value })
                  }
                />

              </label>

              <label>

                Temporary password

                <span className="kd-inline-field">
                  <input
                    type="text"
                    required
                    minLength={8}
                    maxLength={128}
                    autoComplete="new-password"
                    placeholder="At least 8 characters"
                    value={partner.password}
                    onChange={(e) =>
                      setPartner({ ...partner, password: e.target.value })
                    }
                  />
                  <button
                    type="button"
                    className="kd-ghost-btn"
                    onClick={() =>
                      setPartner({ ...partner, password: generatePassword() })
                    }
                  >
                    Generate
                  </button>
                </span>

              </label>

              <p className="kd-help">
                Share the username and password with the partner once. They are not shown again.
              </p>

              <button
                type="submit"
                className="kd-primary-btn"
              >
                <Plus size={17} />
                Add partner
              </button>

            </fieldset>

          </form>

        </article>


      </div>

      {/* DELIVERY PARTNER LIST */}

      <article className="kd-panel">

        <div className="kd-panel-heading">

          <Building2 size={22} />

          <div>
            <h2>Delivery Partners</h2>
            <p>View registered delivery companies.</p>
          </div>

        </div>

        <div className="kd-partner-filters" role="search" aria-label="Filter delivery partners">
          <label className="kd-partner-search">
            <span>Search partners</span>
            <input
              type="search"
              value={partnerSearch}
              onChange={(e) => setPartnerSearch(e.target.value)}
              placeholder="Company, phone or partner ID"
            />
          </label>
          <label className="kd-partner-status-filter">
            <span>Status</span>
            <select value={partnerStatusFilter} onChange={(e) => setPartnerStatusFilter(e.target.value)}>
              <option value="all">All partners</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </label>
          <span className="kd-filter-count">{filteredPartners.length} of {partners.length} partners</span>
          {(partnerSearch || partnerStatusFilter !== "all") && (
            <button type="button" className="kd-clear-filters" onClick={() => { setPartnerSearch(""); setPartnerStatusFilter("all"); }}>
              Clear filters
            </button>
          )}
        </div>

        <div className="kd-table-wrapper">

          <table className="kd-table">

            <thead>
              <tr>
                <th>Partner ID</th>
                <th>Company Name</th>
                <th>Phone</th>
                <th>Total Riders</th>
                <th>Status</th>
                <th>Rating</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>

              {filteredPartners.map((p) => (

                <tr key={p.id}>

                  <td>#{p.id}</td>

                  <td>
                    {p.company_name || "Unnamed Partner"}
                  </td>

                  <td>{p.phone || "—"}</td>

                  <td>
                    {
                      riders.filter(
                        (r) =>
                          String(r.delivery_partner) ===
                          String(p.id)
                      ).length
                    }
                  </td>

                  <td>

                    <span
                      className={`kd-badge ${
                        p.is_active
                          ? "kd-available"
                          : "kd-offline"
                      }`}
                    >
                      {p.is_active
                        ? "Active"
                        : "Inactive"}
                    </span>

                  </td>

                                  <td>{p.rating ? `★ ${p.rating.average} (${p.rating.count})` : "No ratings yet"}</td>
                  <td>
                    <button type="button" disabled={!p.is_active} onClick={() => deletePartner(p)}>
                      {p.is_active ? "Delete" : "Removed"}
                    </button>
                  </td>
                </tr>

              ))}

              {!filteredPartners.length && (

                <tr>
                  <td
                    colSpan="5"
                    className="kd-empty"
                  >
                    {loading
                      ? "Loading partners..."
                      : (partners.length ? "No partners match these filters." : "No delivery partners registered.")}
                  </td>
                </tr>

              )}

            </tbody>

          </table>

        </div>

      </article>

      {/* ASSIGN RIDER */}

      <article className="kd-panel">

        <div className="kd-panel-heading">

          <ClipboardList size={22} />

          <div>
            <h2>Assign Ready Order</h2>
            <p>
              Assign an available rider to a
              prepared order.
            </p>
          </div>

        </div>

        <form onSubmit={assignRider}>

          <fieldset
            className="kd-assign-fields"
            disabled={isBusy}
          >

            <label>

              Ready Order

              <select
                required
                value={oid}
                onChange={(e) => {
                  setOid(e.target.value);
                  setRid("");
                }}
              >

                <option value="">
                  Select ready order
                </option>

                {readyOrders.map((o) => (

                  <option
                    key={o.id}
                    value={o.id}
                  >
                    {o.orderId} — {o.branch}
                  </option>

                ))}

              </select>

            </label>

            <label>

              Available Rider

              <select
                disabled={!selectedOrder}
                value={rid}
                onChange={(e) =>
                  setRid(e.target.value)
                }
              >

                <option value="">
                  Automatic assignment
                </option>

                {eligibleRiders.map((r) => (

                  <option
                    key={r.id}
                    value={r.id}
                  >
                    {r.name}
                  </option>

                ))}

              </select>

            </label>

            <button
              type="submit"
              className="kd-primary-btn"
              disabled={
                isBusy ||
                !selectedOrder ||
                !eligibleRiders.length ||
                (
                  rid &&
                  !eligibleRiders.some(
                    (r) =>
                      String(r.id) === String(rid)
                  )
                )
              }
            >
              <Bike size={17} />
              Assign Rider
            </button>

          </fieldset>

        </form>

        {selectedOrder && !eligibleRiders.length && (

          <p className="kd-hint">
            No available riders in this order's branch.
          </p>

        )}

      </article>

      {/* ACTIVE DELIVERIES */}

      <article className="kd-panel">

        <div className="kd-panel-heading">

          <Truck size={22} />

          <div>
            <h2>Active Deliveries</h2>
            <p>Track and update delivery progress.</p>
          </div>

        </div>

        <div className="kd-table-wrapper">

          <table className="kd-table">

            <thead>
              <tr>
                <th>Order ID</th>
                <th>Rider</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>

              {activeAssignments.map((a) => {

                const order = orders.find(
                  (o) =>
                    String(o.id) ===
                    String(a.order_id)
                );

                const action =
                  deliveryActions[order?.status];

                return (

                  <tr key={a.id}>

                    <td>
                      {order?.orderId || a.order_id}
                    </td>

                    <td>{a.rider_name}</td>

                    <td>

                      <span className="kd-badge kd-active">
                        {order?.status ||
                          "Status unavailable"}
                      </span>

                    </td>

                    <td>

                      {action ? (

                        <button
                          className="kd-small-btn"
                          disabled={isBusy}
                          onClick={() =>
                            updateDelivery(
                              a.id,
                              action.endpoint
                            )
                          }
                        >
                          {action.label}
                        </button>

                      ) : (

                        "—"

                      )}

                    </td>

                  </tr>

                );

              })}

              {!activeAssignments.length && (

                <tr>
                  <td
                    colSpan="4"
                    className="kd-empty"
                  >
                    {loading
                      ? "Loading deliveries..."
                      : "No active deliveries found."}
                  </td>
                </tr>

              )}

            </tbody>

          </table>

        </div>

      </article>

      {/* RIDER MANAGEMENT */}

      <article className="kd-panel">

        <div className="kd-panel-heading">

          <Users size={22} />

          <div>
            <h2>Rider Management</h2>
            <p>Manage rider availability and status.</p>
          </div>

        </div>

        <div className="kd-table-wrapper">

          <table className="kd-table">

            <thead>
              <tr>
                <th>Rider Name</th>
                <th>Branch</th>
                <th>Vehicle</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>

              {riders.map((r) => (

                <tr key={r.id}>

                  <td>{r.name}</td>

                  <td>{r.branch_name}</td>

                  <td>
                    {r.vehicle_number || "—"}
                  </td>

                  <td>

                    <span
                      className={`kd-badge kd-${r.status.toLowerCase()}`}
                    >
                      {r.status.replaceAll("_", " ")}
                    </span>

                  </td>

                  <td>

                    {["AVAILABLE", "OFFLINE"].includes(
                      r.status
                    ) &&
                    !activeAssignments.some(
                      (a) =>
                        String(a.rider) === String(r.id)
                    ) ? (

                      <button
                        className="kd-small-btn"
                        disabled={isBusy}
                        onClick={() =>
                          updateAvailability(r)
                        }
                      >

                        {r.status === "AVAILABLE"
                          ? "Set Offline"
                          : "Set Available"}

                      </button>

                    ) : (

                      "On Assignment"

                    )}

                                      <button
                      className="kd-small-btn kd-danger-btn"
                      disabled={isBusy || r.status === "ON_DELIVERY"}
                      onClick={() => removeRider(r)}
                    >
                      Remove
                    </button>
                  </td>

                </tr>

              ))}

              {!riders.length && (

                <tr>
                  <td
                    colSpan="5"
                    className="kd-empty"
                  >
                    {loading
                      ? "Loading riders..."
                      : "No riders registered yet."}
                  </td>
                </tr>

              )}

            </tbody>

          </table>

        </div>

      </article>

      {/* COMPLETED DELIVERY HISTORY */}

      <article className="kd-panel">

        <div className="kd-panel-heading">

          <PackageCheck size={22} />

          <div>
            <h2>Completed Deliveries</h2>
            <p>View completed delivery history.</p>
          </div>

        </div>

        <div className="kd-table-wrapper">

          <table className="kd-table">

            <thead>
              <tr>
                <th>Order ID</th>
                <th>Rider</th>
                <th>Completed At</th>
                <th>Status</th>
              </tr>
            </thead>

            <tbody>

              {completedAssignments.map((a) => {

                const order = orders.find(
                  (o) =>
                    String(o.id) ===
                    String(a.order_id)
                );

                return (

                  <tr key={a.id}>

                    <td>
                      {order?.orderId || a.order_id}
                    </td>

                    <td>{a.rider_name}</td>

                    <td>
                      {new Date(
                        a.completed_at
                      ).toLocaleString("en-IN")}
                    </td>

                    <td>
                      <span className="kd-badge kd-available">
                        Delivered
                      </span>
                    </td>

                  </tr>

                );

              })}

              {!completedAssignments.length && (

                <tr>
                  <td
                    colSpan="4"
                    className="kd-empty"
                  >
                    {loading
                      ? "Loading history..."
                      : "No completed deliveries yet."}
                  </td>
                </tr>

              )}

            </tbody>

          </table>

        </div>

      </article>

    </section>
    </>
  );
}
