"use client";

import { useState, useEffect, useCallback } from "react";
import { Wine } from "@/data/wines";
import { SiteContent } from "@/data/content";

interface AdminData {
  wines: Wine[];
  content: SiteContent;
}

interface Order {
  ref: string;
  sessionId: string;
  created: number;
  amount: number;
  currency: string;
  paymentStatus: string;
  deliveryMethod: "delivery" | "pickup";
  customer: { name: string | null; email: string | null; phone: string | null };
  address: { line1: string | null; line2: string | null; postalCode: string | null; city: string | null; country: string | null } | null;
  items: { name: string; qty: number }[];
  dpd: { reference: string; tracking: { code: string; url: string }[] } | null;
}


export default function AdminPage() {
  const [password, setPassword] = useState("");
  const [token, setToken] = useState("");
  const [error, setError] = useState("");
  const [data, setData] = useState<AdminData | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersError, setOrdersError] = useState("");
  const [ordersLoading, setOrdersLoading] = useState(false);

  const login = async () => {
    setError("");
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (!res.ok) { setError("Invalid password"); return; }
      const { token: t } = await res.json();
      setToken(t);
      localStorage.setItem("admin-token", t);
    } catch { setError("Login failed"); }
  };

  useEffect(() => {
    const saved = localStorage.getItem("admin-token");
    if (saved) setToken(saved);
  }, []);

  useEffect(() => {
    if (!token) return;
    const headers = { Authorization: `Bearer ${token}` };
    async function loadData() {
      try {
        const [winesRes, contentRes] = await Promise.all([
          fetch("/api/admin/data?type=wines", { headers }),
          fetch("/api/admin/data?type=content", { headers }),
        ]);
        if (!winesRes.ok || !contentRes.ok) {
          setToken("");
          localStorage.removeItem("admin-token");
          return;
        }
        const wines = await winesRes.json();
        const content = await contentRes.json();
        setData({ wines, content });
      } catch {
        setToken("");
        localStorage.removeItem("admin-token");
      }
    }
    loadData();
  }, [token]);

  const loadOrders = useCallback(async () => {
    if (!token) return;
    setOrdersLoading(true);
    setOrdersError("");
    try {
      const res = await fetch("/api/admin/orders", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) { setOrdersError("Stripe unreachable — try again."); return; }
      const json: { orders: Order[] } = await res.json();
      setOrders(json.orders ?? []);
    } catch {
      setOrdersError("Stripe unreachable — try again.");
    } finally {
      setOrdersLoading(false);
    }
  }, [token]);

  useEffect(() => { loadOrders(); }, [loadOrders]);

  const saveAdminData = async (type: string, payload: unknown) => {
    setSaving(true);
    setMessage("");
    try {
      const res = await fetch("/api/admin/data", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ type, data: payload }),
      });
      if (res.ok) setMessage(`${type} saved successfully`);
      else setMessage("Save failed");
    } catch { setMessage("Save failed"); }
    setSaving(false);
  };

  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-cream">
        <div className="max-w-sm w-full p-8">
          <h1 className="font-playfair text-2xl text-ink mb-6 text-center">Admin</h1>
          {error && <p className="text-wine text-sm mb-4 text-center">{error}</p>}
          <label htmlFor="admin-password" className="sr-only">Password</label>
          <input
            id="admin-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            className="w-full border border-ink/15 px-4 py-3 text-sm bg-transparent mb-4"
            onKeyDown={(e) => e.key === "Enter" && login()}
          />
          <button onClick={login} className="btn-mustard w-full text-center">Login</button>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-cream">
        <p className="text-warmgray">Loading...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-cream p-8">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <h1 className="font-playfair text-2xl text-ink">Admin — La Grocerie</h1>
          <button
            onClick={() => { setToken(""); localStorage.removeItem("admin-token"); }}
            className="text-xs text-warmgray hover:text-wine"
          >
            Logout
          </button>
        </div>

        {message && <p className="text-olive text-sm mb-4">{message}</p>}

        <div className="space-y-8">
          {/* Orders — read straight from Stripe, enriched with the DPD record */}
          <div className="bg-white/50 p-6 border border-ink/5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-playfair text-lg text-ink">
                Orders {orders.length > 0 && <span className="text-wine">({orders.length})</span>}
              </h2>
              <button onClick={loadOrders} className="text-[10px] uppercase tracking-wider text-warmgray hover:text-wine">
                ↻ Refresh
              </button>
            </div>
            <p className="text-xs text-warmgray/70 mb-3">
              The 25 most recent paid orders, read live from Stripe. Nothing is stored here.
            </p>

            {ordersError && <p className="text-xs text-wine mb-2">{ordersError}</p>}
            {ordersLoading && orders.length === 0 && <p className="text-xs text-warmgray">Loading...</p>}
            {!ordersLoading && !ordersError && orders.length === 0 && (
              <p className="text-xs text-warmgray">No orders yet.</p>
            )}

            <div className="space-y-3">
              {orders.map((o) => (
                <div key={o.sessionId} className="border border-ink/10 p-3 text-xs">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mb-2">
                    <span className="font-mono text-ink">#{o.ref}</span>
                    <span className="text-warmgray">{new Date(o.created).toLocaleString("fr-FR")}</span>
                    <span className="text-ink font-medium">{(o.amount / 100).toFixed(2)} {o.currency}</span>
                    <span className="uppercase tracking-wider text-[9px] text-warmgray">
                      {o.deliveryMethod === "delivery" ? "Delivery" : "Pickup"}
                    </span>
                    {o.paymentStatus !== "paid" && (
                      <span className="text-[9px] uppercase tracking-wider text-wine">{o.paymentStatus}</span>
                    )}
                  </div>

                  <div className="text-warmgray mb-1">
                    {o.customer.name && <span className="text-ink">{o.customer.name}</span>}
                    {o.customer.email && <span> · {o.customer.email}</span>}
                    {o.customer.phone && <span> · {o.customer.phone}</span>}
                  </div>

                  {o.address && (
                    <div className="text-warmgray mb-1">
                      {o.address.line1}{o.address.line2 ? `, ${o.address.line2}` : ""} — {o.address.postalCode} {o.address.city} ({o.address.country})
                    </div>
                  )}

                  {o.items.length > 0 && (
                    <ul className="text-ink mb-1 space-y-0.5">
                      {o.items.map((it, i) => (
                        <li key={i}><span className="text-warmgray">{it.qty} ×</span> {it.name}</li>
                      ))}
                    </ul>
                  )}

                  {o.dpd && (
                    <div className="text-warmgray border-t border-ink/10 pt-2 mt-2">
                      DPD <span className="font-mono text-ink">{o.dpd.reference}</span>
                      {o.dpd.tracking.length > 0 ? (
                        <> — {o.dpd.tracking.map((t) => (
                          <a key={t.code} href={t.url} target="_blank" rel="noopener noreferrer" className="text-wine hover:underline mr-2 font-mono">{t.code}</a>
                        ))}</>
                      ) : (
                        <> — draft awaiting confirmation in Web Parcel</>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Wines — read-only (managed from Vins Fins admin) */}
          <div className="bg-white/50 p-6 border border-ink/5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-playfair text-lg text-ink">Wines ({data.wines.length})</h2>
              <span className="text-[10px] uppercase tracking-wider text-warmgray">
                Read-only · Edit from Vins Fins admin
              </span>
            </div>
            <p className="text-xs text-warmgray/70 mb-3">
              The wine catalog is shared with Vins Fins and is authoritative there. Edits here are blocked server-side (403) to prevent divergence and stock races.
            </p>
            <textarea
              readOnly
              className="w-full h-64 border border-ink/10 p-4 text-xs font-mono bg-transparent opacity-60"
              value={JSON.stringify(data.wines, null, 2)}
            />
          </div>

          {/* Content */}
          <div className="bg-white/50 p-6 border border-ink/5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-playfair text-lg text-ink">Site Content</h2>
              <button
                onClick={() => saveAdminData("content", data.content)}
                disabled={saving}
                className="btn-mustard text-[9px]"
              >
                {saving ? "Saving..." : "Save Content"}
              </button>
            </div>
            <textarea
              className="w-full h-64 border border-ink/10 p-4 text-xs font-mono bg-transparent"
              value={JSON.stringify(data.content, null, 2)}
              onChange={(e) => {
                try {
                  const parsed = JSON.parse(e.target.value);
                  setData({ ...data, content: parsed });
                } catch { /* invalid JSON, ignore */ }
              }}
            />
          </div>

        </div>
      </div>
    </div>
  );
}
