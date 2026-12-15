
import { useEffect } from "react";
import {
  X,
  CheckCircle2,
  XCircle,
  Clock3,
} from "lucide-react";

const formatCurrency = (value) => {
  const amount = Number(
    String(value ?? 0).replace(/[₹,]/g, "")
  );

  if (!Number.isFinite(amount)) {
    return "₹0";
  }

  return `₹${amount.toLocaleString("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
};

export default function OrderDetails({
  order,
  onClose,
  onStatusChange,
}) {
  useEffect(() => {
    if (!order) return;

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleEscape);

    return () => {
      window.removeEventListener("keydown", handleEscape);
    };
  }, [order, onClose]);

  if (!order) return null;

  const changeStatus = async (newStatus) => {
    if(await onStatusChange(order.id, newStatus))onClose();
  };

  return (
    <div
      className="modal-overlay"
      onClick={onClose}
    >
      <div
        className="order-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="order-modal-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-header">
          <h2 id="order-modal-title">
            Order Details - {order.id}
          </h2>

          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            aria-label="Close order details"
          >
            <X size={20} />
          </button>
        </div>

        <div className="modal-info">
          <div>
            <span>Customer</span>
            <strong>{order.customer || "N/A"}</strong>
          </div>

          <div>
            <span>Branch</span>
            <strong>{order.branch || "N/A"}</strong>
          </div>

          <div>
            <span>Platform</span>
            <strong>{order.platform || "N/A"}</strong>
          </div>

          <div>
            <span>Status</span>
            <strong
              className={`status-badge status-${(
                order.status || "unknown"
              ).toLowerCase()}`}
            >
              {order.status || "Unknown"}
            </strong>
          </div>

          <div>
            <span>Order Time</span>
            <strong>
              <Clock3 size={15} />
              {order.time || "N/A"}
            </strong>
          </div>
        </div>

        <div className="modal-items">
          <h3>Order Items</h3>
          <p>{order.items || "No items available"}</p>
        </div>

        <div className="modal-total">
          <span>Total Amount</span>
          <strong>
            {formatCurrency(
              order.amount ?? order.total
            )}
          </strong>
        </div>

        <div className="modal-actions">
          {order.status === "New" && (
            <>
              <button
                type="button"
                className="action-btn reject-btn"
                onClick={() =>
                  changeStatus("Cancelled")
                }
              >
                <XCircle size={17} />
                Reject
              </button>

              <button
                type="button"
                className="action-btn accept-btn"
                onClick={() =>
                  changeStatus("Accepted")
                }
              >
                <CheckCircle2 size={17} />
                Accept Order
              </button>
            </>
          )}

          {order.status === "Preparing" && (
            <button
              type="button"
              className="action-btn accept-btn"
              onClick={() =>
                changeStatus("Ready")
              }
            >
              <CheckCircle2 size={17} />
              Mark Ready
            </button>
          )}

          {order.status === "Accepted" && <button className="action-btn accept-btn" onClick={()=>changeStatus('Preparing')}>Start Preparing</button>}
          {order.status === "Ready" && <p>Waiting for rider assignment</p>}
          {["Delivered", "Cancelled"].includes(
            order.status
          ) && (
            <p className="order-final-status">
              This order is {order.status.toLowerCase()}.
              No further actions are available.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
