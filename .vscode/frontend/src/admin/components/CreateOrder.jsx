
import { useEffect, useState } from "react";
import { listLuxMenu } from "../services/menuApi";
import {
  X,
  Plus,
  Minus,
  ShoppingBag,
} from "lucide-react";



export default function CreateOrder({
  onClose,
  onCreate,
}) {
  const [customer, setCustomer] = useState("");
  const [branch, setBranch] = useState("Chennai");
  const [platform, setPlatform] = useState(
    "LUXMOR RESTAURANT Direct"
  );
  const [cart, setCart] = useState({});
  const [menuItems, setMenuItems] = useState([]);
  const [menuError, setMenuError] = useState("");

  useEffect(() => {
    let active = true;
    listLuxMenu()
      .then((items) => {
        if (active) setMenuItems(items.filter((item) => item.available && item.price >= 1));
      })
      .catch((err) => {
        if (active) setMenuError(err.message || "Unable to load menu items.");
      });
    return () => {
      active = false;
    };
  }, []);

  const addItem = (id) => {
    setCart((previous) => ({
      ...previous,
      [id]: (previous[id] || 0) + 1,
    }));
  };

  const removeItem = (id) => {
    setCart((previous) => ({
      ...previous,
      [id]: Math.max(
        0,
        (previous[id] || 0) - 1
      ),
    }));
  };

  const selectedItems = menuItems.filter(
    (item) => (cart[item.id] || 0) > 0
  );

  const total = selectedItems.reduce(
    (sum, item) =>
      sum + item.price * cart[item.id],
    0
  );

  const totalQuantity = selectedItems.reduce(
    (sum, item) => sum + cart[item.id],
    0
  );

  const handleSubmit = (event) => {
    event.preventDefault();

    if (!customer.trim()) {
      alert("Enter customer name.");
      return;
    }

    if (selectedItems.length === 0) {
      alert("Select at least one menu item.");
      return;
    }

    onCreate({
      customer: customer.trim(),
      branch,
      platform,
      items: selectedItems
        .map(
          (item) =>
            `${cart[item.id]} ${item.name}`
        )
        .join(", "),
      amount: total,
    });
  };

  return (
    <div
      className="create-order-overlay"
      onClick={onClose}
    >
      <div
        className="create-order-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-order-title"
        onClick={(event) =>
          event.stopPropagation()
        }
      >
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
            onClick={onClose}
            aria-label="Close"
          >
            <X size={22} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="create-order-fields">
            <label>
              Customer Name

              <input
                required
                autoFocus
                placeholder="Enter customer name"
                value={customer}
                onChange={(event) =>
                  setCustomer(event.target.value)
                }
              />
            </label>

            <label>
              Branch

              <select
                value={branch}
                onChange={(event) =>
                  setBranch(event.target.value)
                }
              >
                <option>Chennai</option>
                <option>Bangalore</option>
              </select>
            </label>

            <label>
              Order Platform

              <select
                value={platform}
                onChange={(event) =>
                  setPlatform(event.target.value)
                }
              >
                <option>LUXMOR RESTAURANT Direct</option>
                <option>Swiggy</option>
                <option>Zomato</option>
              </select>
            </label>
          </div>

          <div className="create-order-menu">
            <h3>Select Menu Items</h3>

            {menuItems.map((item) => (
              <div
                className="create-order-item"
                key={item.id}
              >
                <div>
                  <strong>{item.name}</strong>
                  <p>₹{item.price}</p>
                </div>

                <div className="create-order-quantity">
                  <button
                    type="button"
                    disabled={!cart[item.id]}
                    aria-label={`Remove ${item.name}`}
                    onClick={() =>
                      removeItem(item.id)
                    }
                  >
                    <Minus size={16} />
                  </button>

                  <span>
                    {cart[item.id] || 0}
                  </span>

                  <button
                    type="button"
                    aria-label={`Add ${item.name}`}
                    onClick={() =>
                      addItem(item.id)
                    }
                  >
                    <Plus size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="create-order-summary">
            <div>
              <p>
                Total Items: {totalQuantity}
              </p>

              <span>Order Status: New</span>
            </div>

            <div>
              <p>Total Amount</p>

              <h2>
                ₹{total.toLocaleString("en-IN")}
              </h2>
            </div>
          </div>

          <div className="create-order-footer">
            <button
              type="button"
              className="create-order-cancel"
              onClick={onClose}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="new-order-btn"
              disabled={
                !customer.trim() || total === 0
              }
            >
              <ShoppingBag size={18} />
              Create Order
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
