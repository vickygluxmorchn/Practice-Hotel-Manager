
import { useState, useEffect, useRef } from "react";

import {
  Bell,
  ShieldCheck,
  Coffee,
  MapPin,
  ChevronDown,
  Clock3,
  X,
  UserRound,
  CheckCircle2,
  BellRing,
  Bike,
} from "lucide-react";

import { useOrders } from "../context/OrderContext";

export default function Header({
  branch,
  onBranchChange,
  branches = ["Chennai", "Bangalore"],
}) {
  const { readyOrders } = useOrders();

  const [selectedBranch, setSelectedBranch] =
    useState("All Branches");

  const [activePopup, setActivePopup] =
    useState(null);

  const popupRef = useRef(null);

  const currentBranch = branch ?? selectedBranch;

  // ==================================
  // FOOD READY NOTIFICATIONS
  // ==================================

  const readyNotifications = readyOrders.filter(
    (order) =>
      currentBranch === "All Branches" ||
      order.branch === currentBranch
  );

  const notificationCount =
    readyNotifications.length;

  // ==================================
  // BRANCH SELECTION
  // ==================================

  const handleBranchChange = (event) => {
    const value = event.target.value;

    setSelectedBranch(value);
    onBranchChange?.(value);
    setActivePopup(null);
  };

  // ==================================
  // OPEN AND CLOSE POPUP
  // ==================================

  const togglePopup = (name) => {
    setActivePopup((previous) =>
      previous === name ? null : name
    );
  };

  // ==================================
  // OUTSIDE CLICK AND ESCAPE
  // ==================================

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        popupRef.current &&
        !popupRef.current.contains(event.target)
      ) {
        setActivePopup(null);
      }
    };

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setActivePopup(null);
      }
    };

    document.addEventListener(
      "mousedown",
      handleOutsideClick
    );

    document.addEventListener(
      "keydown",
      handleEscape
    );

    return () => {
      document.removeEventListener(
        "mousedown",
        handleOutsideClick
      );

      document.removeEventListener(
        "keydown",
        handleEscape
      );
    };
  }, []);

  const currentDate = new Date().toLocaleDateString(
    "en-IN",
    {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }
  );

  return (
    <header className="kingdom-header">

      {/* TOP BAR */}

      <div className="kingdom-topbar">

        <div className="kingdom-workspace">
          <Coffee size={20} />

          <div>
            <span>WORKSPACE</span>
            <strong>LUXMOR RESTAURANT Operations</strong>
          </div>
        </div>

        <div
          className="kingdom-header-actions"
          ref={popupRef}
        >

          {/* BRANCH DROPDOWN */}

          <div className="kingdom-header-branch">
            <MapPin size={18} />

            <select
              aria-label="Select branch"
              value={currentBranch}
              onChange={handleBranchChange}
            >
              <option value="All Branches">
                All Branches
              </option>

              {branches
                .filter(
                  (item) => item !== "All Branches"
                )
                .map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
            </select>

            <ChevronDown
              size={15}
              className="kingdom-branch-arrow"
            />
          </div>

          {/* DEMO STATUS */}

          <div className="kingdom-header-status">
            <span className="kingdom-header-dot" />
            API workspace
          </div>

          {/* NOTIFICATION BELL */}

          <div className="kingdom-popup-wrapper">

            <button
              type="button"
              className="kingdom-notification"
              title={`${notificationCount} ready orders`}
              aria-label={`Notifications: ${notificationCount} ready orders`}
              aria-expanded={
                activePopup === "notification"
              }
              onClick={() =>
                togglePopup("notification")
              }
            >

              {notificationCount > 0 ? (
                <BellRing
                  size={21}
                  className="kingdom-bell-active"
                />
              ) : (
                <Bell size={21} />
              )}

              {notificationCount > 0 && (
                <span className="kingdom-notification-count">
                  {notificationCount}
                </span>
              )}

            </button>

            {/* NOTIFICATION POPUP */}

            {activePopup === "notification" && (
              <div className="kingdom-popup">

                <div className="kingdom-popup-heading">

                  <h3>
                    Notifications ({notificationCount})
                  </h3>

                  <button
                    type="button"
                    className="kingdom-popup-close"
                    aria-label="Close notifications"
                    onClick={() => setActivePopup(null)}
                  >
                    <X size={17} />
                  </button>

                </div>

                {/* NOTIFICATION LIST */}

                <div className="kingdom-notification-list">

                  {notificationCount === 0 ? (

                    <div className="kingdom-notification-empty">

                      <div className="kingdom-empty-icon">
                        <Bell size={30} />
                      </div>

                      <h4>No new notifications</h4>

                      <p>
                        No food orders waiting for pickup.
                      </p>

                    </div>

                  ) : (

                    readyNotifications.map((order) => (

                      <div
                        className="kingdom-ready-notification"
                        key={order.id}
                      >

                        <div className="kingdom-ready-icon">
                          <CheckCircle2 size={23} />
                        </div>

                        <div className="kingdom-ready-content">

                          <h4>Food Ready for Pickup</h4>

                          <strong>{order.id}</strong>

                          <p>
                            Customer: {order.customer}
                          </p>

                          <p>
                            {order.items}
                          </p>

                          <div className="kingdom-ready-meta">

                            <span>
                              <MapPin size={13} />
                              {order.branch}
                            </span>

                            <span>
                              <Clock3 size={13} />

                              {order.readyAt
                                ? new Date(
                                    order.readyAt
                                  ).toLocaleTimeString(
                                    "en-IN",
                                    {
                                      hour: "2-digit",
                                      minute: "2-digit",
                                    }
                                  )
                                : "Ready"}

                            </span>

                          </div>

                          <div className="kingdom-ready-label">
                            <Bike size={14} />
                            Waiting for delivery partner
                          </div>

                        </div>

                      </div>

                    ))

                  )}

                </div>

                <div className="kingdom-popup-footer">
                  <CheckCircle2 size={15} />
                  Kitchen Notification Center
                </div>

              </div>
            )}

          </div>

          {/* ADMIN PROFILE */}

          <div className="kingdom-popup-wrapper">

            <button
              type="button"
              className="kingdom-admin-profile"
              aria-label="Admin profile"
              aria-expanded={
                activePopup === "profile"
              }
              onClick={() => togglePopup("profile")}
            >

              <div className="kingdom-admin-avatar">
                <ShieldCheck size={24} />
              </div>

              <div className="kingdom-admin-info">
                <strong>Super Admin</strong>
                <span>Operations Manager</span>
              </div>

            </button>

            {activePopup === "profile" && (
              <div className="kingdom-popup">

                <div className="kingdom-popup-heading">

                  <h3>Admin Profile</h3>

                  <button
                    type="button"
                    className="kingdom-popup-close"
                    aria-label="Close profile"
                    onClick={() => setActivePopup(null)}
                  >
                    <X size={17} />
                  </button>

                </div>

                <div className="kingdom-profile-card">

                  <div className="kingdom-profile-icon">
                    <UserRound size={30} />
                  </div>

                  <div>
                    <h4>Super Admin</h4>
                    <p>Operations Manager</p>
                  </div>

                </div>

                <div className="kingdom-profile-details">

                  <div className="kingdom-profile-row">
                    <span>Workspace</span>
                    <strong>LUXMOR RESTAURANT</strong>
                  </div>

                  <div className="kingdom-profile-row">
                    <span>Role</span>
                    <strong>Administrator</strong>
                  </div>

                  <div className="kingdom-profile-row">
                    <span>Branch</span>
                    <strong>{currentBranch}</strong>
                  </div>

                  <div className="kingdom-profile-row">
                    <span>Access Mode</span>
                    <strong>API workspace</strong>
                  </div>

                </div>

                <div className="kingdom-popup-footer">
                  <ShieldCheck size={16} />
                  Demo Admin Profile
                </div>

              </div>
            )}

          </div>

        </div>

      </div>

      {/* HERO BANNER */}

      <div className="kingdom-hero-banner">

        <div className="kingdom-hero-content">

          <div className="kingdom-hero-label">
            <Coffee size={16} />
            <span>LUXMOR RESTAURANT / COMMAND CENTER</span>
          </div>

          <h1>Order Management</h1>

          <p>
            Manage orders from every branch
            and channel in one place.
          </p>

          <div className="kingdom-hero-date">
            <Clock3 size={15} />
            <span>{currentDate}</span>
          </div>

        </div>

        <div className="kingdom-hero-decoration">

          <span>EST.</span>

          <Coffee
            size={35}
            strokeWidth={1.2}
          />

          <span>LUXMOR RESTAURANT</span>

        </div>

      </div>

    </header>
  );
}
