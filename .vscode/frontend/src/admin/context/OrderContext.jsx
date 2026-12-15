
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";

import { api, list } from "../services/api";

const C = createContext(null);

// ORDER STATUS MAPPING

const map = {
  ORDER_RECEIVED: "New",
  ORDER_ACCEPTED: "Accepted",
  PREPARING: "Preparing",
  READY_FOR_PICKUP: "Ready",
  RIDER_ASSIGNED: "Rider Assigned",
  PICKED_UP: "Picked Up",
  OUT_FOR_DELIVERY: "Out for Delivery",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

export function OrderProvider({ children }) {
  const [orders, S] = useState([]);
  const [branches, B] = useState([]);
  const [error, E] = useState("");
  const [loading, L] = useState(true);
  const [updating, U] = useState(false);

  const lock = useRef(false);

  // FETCH ORDERS AND BRANCHES

  const fetchOrders = useCallback(async () => {
    try {
      L(true);

      const [o, b] = await Promise.all([
        list("orders/"),
        list("branches/"),
      ]);

      B(b);

      S(
        o.map((x) => ({
          id: String(x.id),

          orderId:
            x.platform_order_id || `KC-${x.id}`,

          customer: x.customer_name,

          branch: x.branch_name,

          branchId: x.branch,

          platform:
            {
              SWIGGY: "Swiggy",
              ZOMATO: "Zomato",
              LUX_CAFE: "LUXMOR RESTAURANT",
            }[x.platform] || x.platform,

          status: map[x.status] || x.status,

          backendStatus: x.status,

          amount: Number(x.total_amount),

          items: (x.items || [])
            .map(
              (i) => `${i.quantity} ${i.item_name}`
            )
            .join(", "),

          phone: x.customer_phone,

          address: x.delivery_address,

          createdAt: x.created_at,

          updatedAt: x.updated_at,

          statusHistory: x.status_history || [],

          readyAt: (x.status_history || []).find(
            (h) => h.status === "READY_FOR_PICKUP"
          )?.changed_at,

          deliveredAt: x.delivered_at,

          time: new Date(
            x.created_at
          ).toLocaleTimeString("en-IN"),
        }))
      );

      E("");

      return true;
    } catch (e) {
      E(e.message || "Failed to fetch orders.");

      return false;
    } finally {
      L(false);
    }
  }, []);

  // AUTOMATIC INITIAL FETCH

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  // Refresh orders every 5 seconds and on the page-wide refresh.
  useEffect(() => {
    const tick = () => fetchOrders();
    const timer = setInterval(tick, 5000);
    window.addEventListener("admin:refresh", tick);
    return () => {
      clearInterval(timer);
      window.removeEventListener("admin:refresh", tick);
    };
  }, [fetchOrders]);

  // HANDLE API UPDATES

  const mutate = async (fn) => {
    if (lock.current) return false;

    lock.current = true;

    U(true);
    E("");

    try {
      const result = await fn();

      await fetchOrders();

      return result || true;
    } catch (e) {
      E(e.message || "Order update failed.");

      return false;
    } finally {
      lock.current = false;

      U(false);
    }
  };

  // CREATE ORDER

  const createOrder = (data) =>
    mutate(() => api("orders/", "POST", data));

  // UPDATE ORDER STATUS

  const updateOrderStatus = (id, s) => {
    const status = Object.keys(map).find(
      (k) => map[k] === s
    );

    if (!status) {
      E("Invalid order status.");

      return Promise.resolve(false);
    }

    return mutate(() =>
      api(`orders/${id}/update_status/`, "POST", {
        status,
      })
    );
  };

  // FILTER ORDERS BY STATUS

  const by = (s) =>
    orders.filter((o) => o.status === s);

  // TOTAL REVENUE

  const totalRevenue = by("Delivered").reduce(
    (total, order) => total + order.amount,
    0
  );

  // CONTEXT PROVIDER

  return (
    <C.Provider
      value={{
        orders,
        branches,
        error,
        loading,
        updating,

        fetchOrders,
        createOrder,
        updateOrderStatus,

        resetOrders: fetchOrders,

        newOrders: by("New"),

        acceptedOrders: by("Accepted"),

        preparingOrders: by("Preparing"),

        readyOrders: by("Ready"),

        riderAssignedOrders: by("Rider Assigned"),

        pickedUpOrders: by("Picked Up"),

        deliveryOrders: by("Out for Delivery"),

        deliveredOrders: by("Delivered"),

        cancelledOrders: by("Cancelled"),

        totalRevenue,
      }}
    >
      {children}
    </C.Provider>
  );
}

// CUSTOM HOOK

export function useOrders() {
  return useContext(C);
}
