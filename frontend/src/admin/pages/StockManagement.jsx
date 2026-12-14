
import { useEffect, useMemo, useState, useRef } from "react";
import {
  Boxes,
  PackageCheck,
  AlertTriangle,
  PackageX,
  Plus,
  Minus,
  Search,
  Pencil,
  Trash2,
  X,
  CheckCircle2,
  ScanLine,
  RefreshCw,
} from "lucide-react";

import { api, list } from "../services/api";

const emptyForm = {
  name: "",
  category: "Grocery",
  quantity: "",
  minStock: "",
  unit: "pcs",
};

const categories = [
  "Grocery",
  "Beverages",
  "Dairy",
  "Bakery",
  "Vegetables",
  "Meat",
  "Other",
];

// AUTOMATIC STOCK ID

function formatStockId(id) {
  return `STK-${String(id).padStart(3, "0")}`;
}

// BACKEND DATA CONVERSION

function normalizeStock(item) {
  return {
    id: item.id,
    stockCode: formatStockId(item.id),
    name: item.name,
    category: item.category,
    quantity: Number(item.quantity),
    minStock: Number(item.min_stock),
    unit: item.unit,
    createdAt: item.created_at,
  };
}

// STOCK STATUS

function getStatus(item) {
  if (Number(item.quantity) <= 0) {
    return "Out of Stock";
  }

  if (Number(item.quantity) <= Number(item.minStock)) {
    return "Low Stock";
  }

  return "In Stock";
}

function normalizeName(name) {
  return String(name || "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

export default function StockManagement() {
  const [stock, setStock] = useState([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const [successMessage, setSuccessMessage] = useState("");
  const [formError, setFormError] = useState("");
  const [error, setError] = useState("");

  const [newItemId, setNewItemId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const actionLock = useRef(false);

  // FETCH STOCK FROM MYSQL

  const fetchStock = async () => {
    setLoading(true);
    setError("");

    try {
      const data = await list("stock/");

      setStock(data.map(normalizeStock));

      return true;
    } catch (err) {
      console.error("Stock loading failed:", err);
      setError(err.message || "Unable to load stock.");
      return false;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStock();
  }, []);

  // AUTO HIDE SUCCESS MESSAGE

  useEffect(() => {
    if (!successMessage) return;

    const timer = setTimeout(() => {
      setSuccessMessage("");
    }, 4000);

    return () => clearTimeout(timer);
  }, [successMessage]);

  // REMOVE NEW BADGE

  useEffect(() => {
    if (!newItemId) return;

    const timer = setTimeout(() => {
      setNewItemId(null);
    }, 10000);

    return () => clearTimeout(timer);
  }, [newItemId]);

  // DUPLICATE IDENTIFICATION

  const duplicateItem = stock.find(
    (item) =>
      item.id !== editingId &&
      normalizeName(item.name) === normalizeName(form.name)
  );

  // STOCK STATISTICS

  const stats = useMemo(
    () => ({
      total: stock.length,

      inStock: stock.filter(
        (item) => getStatus(item) === "In Stock"
      ).length,

      lowStock: stock.filter(
        (item) => getStatus(item) === "Low Stock"
      ).length,

      outOfStock: stock.filter(
        (item) => getStatus(item) === "Out of Stock"
      ).length,
    }),
    [stock]
  );

  // SEARCH AND FILTER

  const filteredStock = useMemo(() => {
    const query = search.trim().toLowerCase();

    return stock.filter((item) => {
      const matchesSearch =
        item.name.toLowerCase().includes(query) ||
        item.category.toLowerCase().includes(query) ||
        item.stockCode.toLowerCase().includes(query);

      return (
        matchesSearch &&
        (filter === "All" || getStatus(item) === filter)
      );
    });
  }, [stock, search, filter]);

  // ADD STOCK

  const openAdd = () => {
    setEditingId(null);
    setForm({ ...emptyForm });
    setFormError("");
    setModalOpen(true);
  };

  // EDIT STOCK

  const openEdit = (item) => {
    setEditingId(item.id);
    setFormError("");

    setForm({
      name: item.name,
      category: item.category,
      quantity: String(item.quantity),
      minStock: String(item.minStock),
      unit: item.unit,
    });

    setModalOpen(true);
  };

  // CLOSE MODAL

  const closeModal = () => {
    if (actionLock.current) return;

    setModalOpen(false);
    setFormError("");
  };

  // ESCAPE KEY

  useEffect(() => {
    if (!modalOpen) return;

    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !actionLock.current) {
        setModalOpen(false);
        setFormError("");
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [modalOpen]);

  // ADD / UPDATE STOCK API

  const saveItem = async (event) => {
    event.preventDefault();

    if (actionLock.current) return;

    const quantity = Number(form.quantity);
    const minStock = Number(form.minStock);

    if (
      !form.name.trim() ||
      form.quantity === "" ||
      form.minStock === "" ||
      !Number.isFinite(quantity) ||
      !Number.isFinite(minStock) ||
      quantity < 0 ||
      minStock < 0 ||
      quantity > 99999999.99 ||
      minStock > 99999999.99
    ) {
      setFormError("Please enter valid stock details.");
      return;
    }

    if (duplicateItem) {
      setFormError(
        `${duplicateItem.name} already exists. Please update the existing stock item.`
      );
      return;
    }

    const itemData = {
      name: form.name.trim().replace(/\s+/g, " "),
      category: form.category,
      quantity: quantity.toFixed(2),
      min_stock: minStock.toFixed(2),
      unit: form.unit,
    };

    actionLock.current = true;
    setBusy(true);
    setFormError("");
    setError("");

    try {
      if (editingId !== null) {
        const response = await api(
          `stock/${editingId}/`,
          "PATCH",
          itemData
        );

        const updatedItem = normalizeStock(response);

        setStock((previous) =>
          previous.map((item) =>
            item.id === editingId ? updatedItem : item
          )
        );

        setSuccessMessage(
          `${updatedItem.name} updated successfully.`
        );
      } else {
        const response = await api(
          "stock/",
          "POST",
          itemData
        );

        const newItem = normalizeStock(response);

        setStock((previous) => [
          newItem,
          ...previous,
        ]);

        setNewItemId(newItem.id);

        setSuccessMessage(
          `${newItem.name} added successfully — ${newItem.stockCode}`
        );

        setSearch("");
        setFilter("All");
      }

      setModalOpen(false);
      setFormError("");

      await fetchStock();

    } catch (err) {
      console.error("Stock save failed:", err);
      setFormError(err.message || "Unable to save stock.");
    } finally {
      actionLock.current = false;
      setBusy(false);
    }
  };

  // INCREASE / DECREASE STOCK API

  const updateQuantity = async (id, change) => {
    if (actionLock.current) return;

    const item = stock.find((item) => item.id === id);

    if (!item) return;

    const newQuantity = Math.max(
      0,
      Number(item.quantity) + change
    );

    actionLock.current = true;
    setBusy(true);
    setError("");

    try {
      const response = await api(
        `stock/${id}/`,
        "PATCH",
        {
          quantity: newQuantity.toFixed(2),
        }
      );

      const updatedItem = normalizeStock(response);

      setStock((previous) =>
        previous.map((item) =>
          item.id === id ? updatedItem : item
        )
      );

      setSuccessMessage(
        `${item.name} quantity updated.`
      );
    } catch (err) {
      console.error("Quantity update failed:", err);
      setError(err.message || "Unable to update quantity.");
    } finally {
      actionLock.current = false;
      setBusy(false);
    }
  };

  // DELETE STOCK API

  const deleteItem = async (id) => {
    if (actionLock.current) return;

    const item = stock.find((item) => item.id === id);

    if (!item) return;

    if (!window.confirm(`Delete ${item.name}?`)) {
      return;
    }

    actionLock.current = true;
    setBusy(true);
    setError("");

    try {
      await api(`stock/${id}/`, "DELETE");

      setStock((previous) =>
        previous.filter((item) => item.id !== id)
      );

      setSuccessMessage(
        `${item.name} deleted successfully.`
      );
    } catch (err) {
      console.error("Stock delete failed:", err);
      setError(err.message || "Unable to delete stock.");
    } finally {
      actionLock.current = false;
      setBusy(false);
    }
  };

  // LIVE STATUS

  const previewStatus = getStatus({
    quantity: Number(form.quantity),
    minStock: Number(form.minStock),
  });

  const getStatusClass = (status) =>
    status === "In Stock"
      ? "stock-good"
      : status === "Low Stock"
      ? "stock-low"
      : "stock-out";

  return (
    <div className="stock-page">

      {/* HEADER */}

      <header className="stock-header">
        <div>
          <p className="eyebrow">
            LUXMOR RESTAURANT / INVENTORY CONTROL
          </p>

          <h1>Stock Management</h1>

          <p>
            Track ingredients, inventory levels and
            low-stock alerts.
          </p>
        </div>

        <button
          className="stock-primary-btn"
          onClick={openAdd}
          disabled={busy || loading || Boolean(error)}
        >
          <Plus size={18} />
          Add Stock Item
        </button>
      </header>

      {/* SUCCESS MESSAGE */}

      {successMessage && (
        <div className="stock-success-message" role="status">
          <CheckCircle2 size={21} />

          <span>{successMessage}</span>

          <button
            aria-label="Dismiss notification"
            onClick={() => setSuccessMessage("")}
          >
            <X size={17} />
          </button>
        </div>
      )}

      {/* ERROR MESSAGE */}

      {error && (
        <div className="stock-form-error" role="alert">
          <AlertTriangle size={18} />
          <p>{error}</p>
        </div>
      )}

      {/* STATISTICS */}

      <section className="stock-stats">
        {[
          {
            label: "Total Products",
            value: stats.total,
            icon: Boxes,
          },
          {
            label: "In Stock",
            value: stats.inStock,
            icon: PackageCheck,
          },
          {
            label: "Low Stock",
            value: stats.lowStock,
            icon: AlertTriangle,
          },
          {
            label: "Out of Stock",
            value: stats.outOfStock,
            icon: PackageX,
          },
        ].map(({ label, value, icon: Icon }) => (
          <div className="stock-stat" key={label}>
            <Icon size={22} />
            <span>{label}</span>
            <strong>{loading ? "..." : value}</strong>
          </div>
        ))}
      </section>

      {/* INVENTORY TABLE */}

      <section className="stock-panel">

        <div className="stock-panel-heading">
          <div>
            <p className="eyebrow">
              INVENTORY CATALOG
            </p>

            <h2>All Stock Items</h2>
          </div>

          <span>{filteredStock.length} Items</span>
        </div>

        {/* SEARCH AND FILTER */}

        <div className="stock-toolbar">

          <div className="stock-search">
            <Search size={18} />

            <input
              placeholder="Search ingredient or stock ID..."
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
            />
          </div>

          <select
            aria-label="Filter stock status"
            value={filter}
            onChange={(event) =>
              setFilter(event.target.value)
            }
          >
            <option value="All">All Stock</option>
            <option value="In Stock">In Stock</option>
            <option value="Low Stock">Low Stock</option>
            <option value="Out of Stock">
              Out of Stock
            </option>
          </select>

          <button
            className="stock-primary-btn"
            onClick={fetchStock}
            disabled={loading || busy}
          >
            <RefreshCw size={17} />
            {loading ? "Loading..." : "Refresh"}
          </button>

        </div>

        <div className="stock-table-wrap">

          <table className="stock-table">

            <thead>
              <tr>
                <th>Stock ID</th>
                <th>Ingredient</th>
                <th>Category</th>
                <th>Quantity</th>
                <th>Minimum</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>

              {!loading && filteredStock.map((item) => {
                const status = getStatus(item);

                return (
                  <tr
                    key={item.id}
                    className={
                      newItemId === item.id
                        ? "stock-new-row"
                        : ""
                    }
                  >
                    <td>
                      <span className="stock-id-code">
                        {item.stockCode}
                      </span>
                    </td>

                    <td className="stock-name">
                      <div className="stock-name-content">
                        <span>{item.name}</span>

                        {newItemId === item.id && (
                          <span className="stock-new-badge">
                            NEW
                          </span>
                        )}
                      </div>
                    </td>

                    <td>{item.category}</td>

                    <td>
                      {item.quantity} {item.unit}
                    </td>

                    <td>
                      {item.minStock} {item.unit}
                    </td>

                    <td>
                      <span
                        className={`stock-status ${getStatusClass(status)}`}
                      >
                        {status}
                      </span>
                    </td>

                    <td>
                      <div className="stock-actions">

                        <button
                          title="Decrease stock"
                          aria-label={`Decrease ${item.name}`}
                          disabled={busy || Number(item.quantity) <= 0}
                          onClick={() =>
                            updateQuantity(item.id, -1)
                          }
                        >
                          <Minus size={15} />
                        </button>

                        <button
                          title="Increase stock"
                          aria-label={`Increase ${item.name}`}
                          disabled={busy}
                          onClick={() =>
                            updateQuantity(item.id, 1)
                          }
                        >
                          <Plus size={15} />
                        </button>

                        <button
                          title="Edit"
                          aria-label={`Edit ${item.name}`}
                          disabled={busy}
                          onClick={() => openEdit(item)}
                        >
                          <Pencil size={15} />
                        </button>

                        <button
                          className="stock-delete-btn"
                          title="Delete"
                          aria-label={`Delete ${item.name}`}
                          disabled={busy}
                          onClick={() => deleteItem(item.id)}
                        >
                          <Trash2 size={15} />
                        </button>

                      </div>
                    </td>
                  </tr>
                );
              })}

              {loading && (
                <tr>
                  <td colSpan={7} className="stock-empty">
                    Loading inventory...
                  </td>
                </tr>
              )}

              {!loading && filteredStock.length === 0 && (
                <tr>
                  <td colSpan={7} className="stock-empty">
                    {error
                      ? "Unable to load inventory. Please refresh."
                      : "No stock items found."}
                  </td>
                </tr>
              )}

            </tbody>
          </table>
        </div>
      </section>

      {/* ADD / EDIT MODAL */}

      {modalOpen && (
        <div
          className="stock-modal-overlay"
          onClick={closeModal}
        >
          <div
            className="stock-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="stock-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="stock-modal-header">

              <div>
                <p className="eyebrow">
                  SMART INVENTORY
                </p>

                <h2 id="stock-modal-title">
                  {editingId !== null
                    ? "Edit Stock Item"
                    : "Add Stock Item"}
                </h2>
              </div>

              <button
                onClick={closeModal}
                aria-label="Close"
                disabled={busy}
              >
                <X size={20} />
              </button>

            </div>

            {/* AUTOMATIC ID */}

            <div className="stock-identification">
              <ScanLine size={24} />

              <div>
                <small>Automatic Stock Identification</small>

                <strong>
                  {editingId !== null
                    ? formatStockId(editingId)
                    : "Auto-generated on save"}
                </strong>
              </div>

              <CheckCircle2 size={19} />
            </div>

            <form
              className="stock-form"
              onSubmit={saveItem}
            >

              <label>
                Ingredient Name

                <input
                  required
                  autoFocus
                  maxLength={150}
                  disabled={busy}
                  placeholder="Enter ingredient name"
                  value={form.name}
                  onChange={(event) => {
                    setForm({
                      ...form,
                      name: event.target.value,
                    });

                    setFormError("");
                  }}
                />
              </label>

              {/* DUPLICATE WARNING */}

              {duplicateItem && (
                <div
                  className="stock-duplicate-warning"
                  role="alert"
                >
                  <AlertTriangle size={18} />

                  <div>
                    <strong>
                      Duplicate ingredient detected
                    </strong>

                    <p>
                      {duplicateItem.name} already exists
                      with ID {duplicateItem.stockCode}.
                    </p>

                    <p>
                      Available quantity: {duplicateItem.quantity}{" "}
                      {duplicateItem.unit}
                    </p>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => openEdit(duplicateItem)}
                    >
                      Update Existing Stock
                    </button>
                  </div>
                </div>
              )}

              <label>
                Category

                <select
                  disabled={busy}
                  value={form.category}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      category: event.target.value,
                    })
                  }
                >
                  {categories.map((category) => (
                    <option key={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Quantity

                <input
                  type="number"
                  min="0"
                  max="99999999.99"
                  step="0.01"
                  required
                  disabled={busy}
                  placeholder="Enter quantity"
                  value={form.quantity}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      quantity: event.target.value,
                    })
                  }
                />
              </label>

              <label>
                Minimum Stock

                <input
                  type="number"
                  min="0"
                  max="99999999.99"
                  step="0.01"
                  required
                  disabled={busy}
                  placeholder="Minimum stock level"
                  value={form.minStock}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      minStock: event.target.value,
                    })
                  }
                />
              </label>

              <label>
                Unit

                <select
                  disabled={busy}
                  value={form.unit}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      unit: event.target.value,
                    })
                  }
                >
                  <option value="pcs">pcs</option>
                  <option value="kg">kg</option>
                  <option value="L">L</option>
                  <option value="g">g</option>
                  <option value="ml">ml</option>
                </select>
              </label>

              {/* LIVE STATUS */}

              {form.quantity !== "" &&
                form.minStock !== "" && (
                  <div className="stock-live-status">

                    <span>Detected Stock Status</span>

                    <span
                      className={`stock-status ${getStatusClass(previewStatus)}`}
                    >
                      {previewStatus}
                    </span>

                  </div>
                )}

              {formError && (
                <p className="stock-form-error" role="alert">
                  {formError}
                </p>
              )}

              <div className="stock-form-footer">

                <button
                  type="button"
                  onClick={closeModal}
                  disabled={busy}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="stock-primary-btn"
                  disabled={busy || Boolean(duplicateItem)}
                >
                  <CheckCircle2 size={18} />

                  {busy
                    ? "Saving..."
                    : editingId !== null
                    ? "Save Changes"
                    : "Add Item"}
                </button>

              </div>
            </form>
          </div>
        </div>
      )}

      <p className="demo-note">
        LUXMOR RESTAURANT inventory — changes are saved
        in the MySQL database through the backend API.
      </p>

    </div>
  );
}
