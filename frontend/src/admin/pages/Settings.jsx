
import { useEffect, useState, useRef } from "react";

import {
  Settings as SettingsIcon,
  Store,
  Bell,
  Save,
  RotateCcw,
  ShieldCheck,
  RefreshCw,
  AlertTriangle,
} from "lucide-react";

import { api } from "../services/api";

const defaultSettings = {
  cafeName: "LUXMOR RESTAURANT",
  branch: "Chennai",
  email: "admin@kingdomcafe.example",
  phone: "",
  currency: "INR",
  autoAccept: false,
  lowStockAlerts: true,
  orderNotifications: true,
  deliveryNotifications: true,
  theme: "dark",
};

export default function Settings() {
  const [settings, setSettings] = useState({
    ...defaultSettings,
  });

  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");

  const actionLock = useRef(false);

  // LOAD SETTINGS FROM DATABASE

  const loadSettings = async () => {
    setLoading(true);
    setLoaded(false);
    setError("");
    setSaved(false);

    try {
      const data = await api("settings/");

      setSettings({
        ...defaultSettings,
        ...data,
      });

      setLoaded(true);

    } catch (error) {
      console.error("Settings loading failed:", error);

      setError(
        error.message || "Unable to load settings."
      );

    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  // SUCCESS MESSAGE TIMER

  useEffect(() => {
    if (!saved) return;

    const timer = setTimeout(
      () => setSaved(false),
      3000
    );

    return () => clearTimeout(timer);
  }, [saved]);

  // UPDATE INPUT VALUES

  const update = (field, value) => {
    setSettings((previous) => ({
      ...previous,
      [field]: value,
    }));

    setSaved(false);
    setError("");
  };

  // SAVE SETTINGS USING DJANGO API

  const persistSettings = async (values) => {
    if (actionLock.current || !loaded) return;

    actionLock.current = true;

    setSaving(true);
    setSaved(false);
    setError("");

    try {
      const payload = {
        cafeName: values.cafeName.trim(),
        branch: values.branch.trim(),
        email: values.email.trim(),
        phone: values.phone.trim(),
        currency: values.currency,
        autoAccept: values.autoAccept,
        lowStockAlerts: values.lowStockAlerts,
        orderNotifications: values.orderNotifications,
        deliveryNotifications: values.deliveryNotifications,
        theme: values.theme,
      };

      const response = await api(
        "settings/",
        "PATCH",
        payload
      );

      setSettings({
        ...defaultSettings,
        ...response,
      });

      setSaved(true);

    } catch (error) {
      console.error("Settings saving failed:", error);

      setError(
        error.message || "Unable to save settings."
      );

    } finally {
      actionLock.current = false;
      setSaving(false);
    }
  };

  // SAVE SETTINGS BUTTON

  const saveSettings = async (event) => {
    event.preventDefault();

    if (
      !settings.cafeName.trim() ||
      !settings.branch.trim() ||
      !settings.email.trim()
    ) {
      setError("Please enter all required details.");
      return;
    }

    await persistSettings(settings);
  };

  // RESET DEFAULT SETTINGS IN DATABASE

  const resetSettings = async () => {
    if (actionLock.current || !loaded) return;

    if (!window.confirm("Reset settings to defaults?")) {
      return;
    }

    await persistSettings({
      ...defaultSettings,
    });
  };

  return (
    <div className="settings-page">

      {/* HEADER */}

      <header className="settings-header">
        <div>
          <p className="eyebrow">
            LUXMOR RESTAURANT / SYSTEM CONTROL
          </p>

          <h1>Settings</h1>

          <p>
            Manage cafe details and dashboard preferences.
          </p>
        </div>

        <div className="settings-header-icon">
          <SettingsIcon size={25} />
        </div>
      </header>

      {/* LOADING MESSAGE */}

      {loading && (
        <p className="demo-note" role="status">
          Loading settings from database...
        </p>
      )}

      {/* ERROR MESSAGE */}

      {error && (
        <div
          role="alert"
          style={{
            color: "#b91c1c",
            padding: "15px",
            marginBottom: "20px",
            border: "1px solid #633535",
            borderRadius: "10px",
          }}
        >
          <AlertTriangle size={18} />

          <p>{error}</p>

          {!loaded && (
            <button
              type="button"
              className="settings-reset-btn"
              onClick={loadSettings}
              disabled={loading || saving}
            >
              <RefreshCw size={17} />
              Retry
            </button>
          )}
        </div>
      )}

      <form onSubmit={saveSettings}>

        <fieldset
          disabled={loading || saving || !loaded}
          style={{
            border: "none",
            padding: 0,
            margin: 0,
            minWidth: 0,
          }}
        >

          <div className="settings-grid">

            {/* CAFE PROFILE */}

            <section className="settings-panel">

              <div className="settings-section-title">
                <Store size={20} />
                <h2>Cafe Profile</h2>
              </div>

              <div className="settings-fields">

                <label>
                  Cafe Name

                  <input
                    value={settings.cafeName}
                    maxLength={150}
                    onChange={(event) =>
                      update("cafeName", event.target.value)
                    }
                    required
                  />
                </label>

                <label>
                  Main Branch

                  <input
                    value={settings.branch}
                    maxLength={150}
                    onChange={(event) =>
                      update("branch", event.target.value)
                    }
                    required
                  />
                </label>

                <label>
                  Email Address

                  <input
                    type="email"
                    value={settings.email}
                    onChange={(event) =>
                      update("email", event.target.value)
                    }
                    required
                  />
                </label>

                <label>
                  Phone Number

                  <input
                    type="tel"
                    maxLength={20}
                    value={settings.phone}
                    onChange={(event) =>
                      update("phone", event.target.value)
                    }
                    placeholder="Enter phone number"
                  />
                </label>

              </div>
            </section>

            {/* OPERATIONS */}

            <section className="settings-panel">

              <div className="settings-section-title">
                <ShieldCheck size={20} />
                <h2>Operations</h2>
              </div>

              <div className="settings-fields">

                <label>
                  Currency

                  <select
                    value={settings.currency}
                    onChange={(event) =>
                      update("currency", event.target.value)
                    }
                  >
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                  </select>
                </label>

                <label className="settings-toggle-row">

                  <span>
                    <strong>Auto Accept Orders</strong>

                    <small>
                      Save your auto-accept preference
                    </small>
                  </span>

                  <input
                    type="checkbox"
                    checked={settings.autoAccept}
                    onChange={(event) =>
                      update("autoAccept", event.target.checked)
                    }
                  />

                </label>

                <label>
                  Dashboard Theme

                  <select
                    value={settings.theme}
                    onChange={(event) =>
                      update("theme", event.target.value)
                    }
                  >
                    <option value="dark">
                      Luxury Dark
                    </option>

                    <option value="light">
                      Light (Preference Only)
                    </option>
                  </select>

                </label>

              </div>
            </section>

            {/* NOTIFICATION PREFERENCES */}

            <section
              className="settings-panel settings-notifications"
            >

              <div className="settings-section-title">
                <Bell size={20} />
                <h2>Notification Preferences</h2>
              </div>

              {[
                {
                  key: "lowStockAlerts",
                  title: "Low Stock Alerts",
                  description: "Preference for inventory alerts",
                },
                {
                  key: "orderNotifications",
                  title: "Order Notifications",
                  description: "Preference for new order alerts",
                },
                {
                  key: "deliveryNotifications",
                  title: "Delivery Notifications",
                  description: "Preference for delivery updates",
                },
              ].map((item) => (

                <label
                  className="settings-toggle-row"
                  key={item.key}
                >

                  <span>
                    <strong>{item.title}</strong>
                    <small>{item.description}</small>
                  </span>

                  <input
                    type="checkbox"
                    checked={settings[item.key]}
                    onChange={(event) =>
                      update(item.key, event.target.checked)
                    }
                  />

                </label>

              ))}

            </section>

          </div>

          {/* SAVE AND RESET BUTTONS */}

          <div className="settings-footer-actions">

            <button
              type="button"
              className="settings-reset-btn"
              onClick={resetSettings}
            >
              <RotateCcw size={17} />
              Reset Defaults
            </button>

            <button
              type="submit"
              className="settings-save-btn"
            >
              <Save size={17} />

              {saving ? "Saving..." : "Save Settings"}

            </button>

          </div>

        </fieldset>

        {/* SUCCESS MESSAGE */}

        {saved && (
          <p
            className="settings-success"
            role="status"
          >
            Settings saved successfully to MySQL!
          </p>
        )}

      </form>

      <p className="demo-note">
        LUXMOR RESTAURANT — Settings are stored in the MySQL
        database through the Django REST API.
        Preferences do not yet control other modules.
      </p>

    </div>
  );
}
