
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

export default function OrderTable({
  orders = [],
  onViewOrder,
}) {
  return (
    <div className="order-table-wrapper">
      <table className="order-table">
        <thead>
          <tr>
            <th scope="col">Order ID</th>
            <th scope="col">Customer</th>
            <th scope="col">Branch</th>
            <th scope="col">Channel</th>
            <th scope="col">Items</th>
            <th scope="col">Amount</th>
            <th scope="col">Status</th>
            <th scope="col">Action</th>
          </tr>
        </thead>

        <tbody>
          {orders.map((order) => {
            const status = order.status || "Unknown";

            return (
              <tr key={order.id}>
                <td>
                  <strong className="order-id-text">
                    {order.id}
                  </strong>
                </td>

                <td>{order.customer || "N/A"}</td>

                <td>{order.branch || "N/A"}</td>

                <td>{order.platform || "N/A"}</td>

                <td>{order.items || "No items"}</td>

                <td className="order-amount">
                  {formatCurrency(
                    order.amount ?? order.total
                  )}
                </td>

                <td>
                  <span
                    className={`status-badge status-${status.toLowerCase()}`}
                  >
                    {status}
                  </span>
                </td>

                <td>
                  <button
                    type="button"
                    className="view-order-btn"
                    onClick={() =>
                      onViewOrder?.(order.id)
                    }
                    aria-label={`View order ${order.id}`}
                  >
                    View Order
                  </button>
                </td>
              </tr>
            );
          })}

          {orders.length === 0 && (
            <tr>
              <td
                colSpan={8}
                className="empty-orders"
              >
                No orders found matching your filters.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
