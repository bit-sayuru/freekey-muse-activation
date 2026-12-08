var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// src/worker.js
var json = /* @__PURE__ */ __name((data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } }), "json");
var corsHeaders = { "access-control-allow-origin": "*", "access-control-allow-methods": "GET,POST,PUT,DELETE,OPTIONS", "access-control-allow-headers": "content-type,authorization" };
var enc = new TextEncoder();
var b64 = /* @__PURE__ */ __name((b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""), "b64");
async function hash(v) {
  return b64(await crypto.subtle.digest("SHA-256", enc.encode(v)));
}
__name(hash, "hash");
function id() {
  return crypto.randomUUID();
}
__name(id, "id");
function clean(s, max = 200) {
  return String(s || "").trim().slice(0, max);
}
__name(clean, "clean");
function lkrToUsd(lkr, env) {
  const rate = Number(env.USD_PER_LKR || 325e-5);
  return (Number(lkr) * rate).toFixed(2);
}
__name(lkrToUsd, "lkrToUsd");
async function paypalToken(env) {
  const credentials = btoa(`${env.PAYPAL_CLIENT_ID}:${env.PAYPAL_CLIENT_SECRET}`);
  const base = env.PAYPAL_ENV === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";
  const r = await fetch(`${base}/v1/oauth2/token`, { method: "POST", headers: { authorization: `Basic ${credentials}`, "content-type": "application/x-www-form-urlencoded" }, body: "grant_type=client_credentials" });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error_description || "PayPal authentication failed");
  return { token: d.access_token, base };
}
__name(paypalToken, "paypalToken");
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[ch]);
}
__name(escapeHtml, "escapeHtml");
function guideToHtml(value) {
  return escapeHtml(value).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#a78bfa">$1</a>').replace(/\r?\n/g, "<br>");
}
__name(guideToHtml, "guideToHtml");
async function sendResendEmail(env, to, subject, html, text) {
  if (!env.RESEND_API_KEY) throw new Error("RESEND_API_KEY is not configured");
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({ from: env.RESEND_FROM || "Freekey Muse <orders@muse.freekeymail.dev>", to: [to], subject, html, text })
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.message || `Resend API returned ${r.status}`);
  return data;
}
__name(sendResendEmail, "sendResendEmail");
async function sendOrderEmails(env, order, productName, delivery) {
  const customer = escapeHtml(order.customer_name);
  const orderId = escapeHtml(order.id);
  const product = escapeHtml(productName);
  const amount = `LKR ${Number(order.amount_lkr).toLocaleString("en-US")}`;
  const guide = String(delivery.activation_guide || "");
  const guideHtml = guide ? `<div style="margin-top:24px;padding:22px;background:#f5f3ff;border:1px solid #ddd6fe;border-radius:12px;color:#241b35"><h3 style="margin:0 0 14px;color:#4c1d95;font-size:18px">Activation guide</h3><div style="color:#302844;font-size:14px;line-height:1.75">${guideToHtml(guide).replace(/<a /g, '<a style="color:#6d28d9;text-decoration:underline" ')}</div></div>` : "";
  const deliveryRows = [];
  const textRows = [];
  if (delivery.temp_email) {
    deliveryRows.push(`<p><b>Temporary email:</b> ${escapeHtml(delivery.temp_email)}</p>`);
    textRows.push(`Temporary email: ${delivery.temp_email}`);
  }
  if (delivery.inbox_url) {
    deliveryRows.push(`<p><b>Inbox link:</b> <a href="${escapeHtml(delivery.inbox_url)}" style="color:#7c3aed">Open your email inbox</a></p>`);
    textRows.push(`Inbox link: ${delivery.inbox_url}`);
  }
  if (delivery.activation_url) {
    deliveryRows.push(`<p><b>Activation website:</b> <a href="${escapeHtml(delivery.activation_url)}" style="color:#7c3aed">Open activation website</a></p>`);
    textRows.push(`Activation website: ${delivery.activation_url}`);
  }
  if (delivery.activation_code) {
    deliveryRows.push(`<p><b>Activation code:</b> ${escapeHtml(delivery.activation_code)}</p>`);
    textRows.push(`Activation code: ${delivery.activation_code}`);
  }
  const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Freekey Muse order confirmation</title></head>
<body style="margin:0;padding:28px 12px;background:#f3f4f6;font-family:Arial,Helvetica,sans-serif;color:#1f2937">
  <div style="max-width:620px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:16px;overflow:hidden">
    <div style="padding:26px 28px;background:#171025">
      <div style="font-size:25px;font-weight:800;letter-spacing:.5px;color:#ffffff">FREEKEY <span style="color:#c4a5fd">MUSE</span></div>
      <div style="margin-top:22px;display:inline-block;padding:7px 12px;border-radius:20px;background:#123c2e;color:#6ee7b7;font-size:12px;font-weight:700;letter-spacing:1.5px">PAYMENT CONFIRMED</div>
      <h1 style="margin:14px 0 8px;color:#ffffff;font-size:27px;line-height:1.25">Payment successful!</h1>
      <p style="margin:0;color:#e5e7eb;font-size:15px;line-height:1.6">Your order has been confirmed, ${customer}.</p>
      <p style="margin:12px 0 0;padding:12px 14px;border-left:3px solid #a78bfa;background:#241a35;color:#eee8fa;font-size:14px;line-height:1.6">We've also sent your order details to the email address you provided. Check your Gmail inbox (or Spam folder) anytime to view them again.</p>
    </div>
    <div style="padding:26px 28px">
      <h2 style="margin:0 0 14px;color:#241b35;font-size:19px">Order summary</h2>
      <div style="padding:16px;background:#f9fafb;border:1px solid #e5e7eb;border-radius:10px;font-size:14px;line-height:1.9;color:#374151">
        <div><strong>Order reference:</strong> ${orderId}</div>
        <div><strong>Product:</strong> ${product}</div>
        <div><strong>Amount:</strong> ${escapeHtml(amount)}</div>
      </div>
      <h2 style="margin:26px 0 14px;color:#241b35;font-size:19px">Your activation details</h2>
      <div style="padding:18px;background:#ffffff;border:1px solid #e5e7eb;border-radius:10px;color:#1f2937;font-size:14px;line-height:1.7">${deliveryRows.join("") || '<p style="margin:0;color:#6b7280">Your activation details will be provided shortly.</p>'}</div>
      ${guideHtml}
      <p style="margin:24px 0 0;color:#6b7280;font-size:12px;line-height:1.6;text-align:center">Keep these details private. Contact Freekey Store support if you need help.</p>
    </div>
  </div>
</body>
</html>`;
  const textBody = `FREEKEY MUSE - Payment successful!\n\nHello ${order.customer_name},\nYour order has been confirmed.\nWe've also sent your order details to the email address you provided. Check your Gmail inbox (or Spam folder) anytime to view them again.\nOrder reference: ${order.id}\nProduct: ${productName}\nAmount: ${amount}\n\nYour activation details:\n${textRows.join("\n")}\n\nActivation guide:\n${guide}\n\nKeep these details private. Contact Freekey Store support if you need help.`;
  await sendResendEmail(env, order.customer_email, `Freekey Muse order confirmed - ${order.id}`, html, textBody);
  if (env.ADMIN_NOTIFICATION_EMAIL) {
    const adminHtml = `<h2>New paid Freekey Muse order</h2><p>Order: ${orderId}<br>Customer: ${customer}<br>Email: ${escapeHtml(order.customer_email)}<br>WhatsApp: ${escapeHtml(order.customer_whatsapp)}<br>Product: ${product}<br>Amount: ${escapeHtml(amount)}</p>`;
    await sendResendEmail(env, env.ADMIN_NOTIFICATION_EMAIL, `New paid order - ${order.id}`, adminHtml, `New paid order\nOrder: ${order.id}\nCustomer: ${order.customer_name}\nEmail: ${order.customer_email}\nWhatsApp: ${order.customer_whatsapp}\nProduct: ${productName}\nAmount: ${amount}`);
  }
}
__name(sendOrderEmails, "sendOrderEmails");
async function adminOK(req, env) {
  const auth = req.headers.get("authorization") || "";
  const token = auth.replace(/^Bearer\s+/i, "");
  if (!token) return false;
  const row = await env.DB.prepare("SELECT expires_at FROM admin_sessions WHERE token_hash=?").bind(await hash(token)).first();
  return !!row && row.expires_at > Date.now();
}
__name(adminOK, "adminOK");
async function requireAdmin(req, env) {
  return await adminOK(req, env);
}
__name(requireAdmin, "requireAdmin");
async function api(req, env) {
  const url = new URL(req.url), path = url.pathname, method = req.method;
  if (method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    if (path === "/api/products" && method === "GET") {
      const { results } = await env.DB.prepare(`SELECT p.id,p.name,p.description,p.activation_guide,p.price_lkr,p.active,
    CASE WHEN p.id IN ('temp-mail','own-gmail') THEN (SELECT COUNT(*) FROM inventory i WHERE i.product_id=p.id AND i.status='available') ELSE NULL END AS stock
    FROM products p ORDER BY p.sort_order`).all();
      return json({ products: results });
    }
    if (path === "/api/orders" && method === "POST") {
      const body = await req.json();
      const productId = clean(body.product_id, 40), name = clean(body.name, 100), email = clean(body.email, 180).toLowerCase(), whatsapp = clean(body.whatsapp, 30);
      if (!name || !/^\S+@\S+\.\S+$/.test(email) || whatsapp.replace(/\D/g, "").length < 8) return json({ error: "Enter your name, valid Gmail/email address and WhatsApp number." }, 400);
      const p = await env.DB.prepare("SELECT * FROM products WHERE id=? AND active=1").bind(productId).first();
      if (!p || !["temp-mail", "own-gmail"].includes(productId)) return json({ error: "This package is not available for online checkout." }, 400);
      if (!p.price_lkr || p.price_lkr < 1) return json({ error: "This package is not yet priced. Please contact the store." }, 400);
      const stock = await env.DB.prepare("SELECT COUNT(*) AS n FROM inventory WHERE product_id=? AND status='available'").bind(productId).first();
      if (!stock?.n) return json({ error: "Sorry, this package is currently out of stock." }, 409);
      const orderId = id(), usd = lkrToUsd(p.price_lkr, env);
      await env.DB.prepare("INSERT INTO orders(id,product_id,customer_name,customer_email,customer_whatsapp,amount_lkr,amount_usd) VALUES(?,?,?,?,?,?,?)").bind(orderId, productId, name, email, whatsapp, p.price_lkr, usd).run();
      const { token, base } = await paypalToken(env);
      const pr = await fetch(`${base}/v2/checkout/orders`, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json", "prefer": "return=representation" }, body: JSON.stringify({ intent: "CAPTURE", purchase_units: [{ reference_id: orderId, custom_id: orderId, description: p.name, amount: { currency_code: "USD", value: usd } }], payment_source: { paypal: { experience_context: { payment_method_preference: "IMMEDIATE_PAYMENT_REQUIRED", brand_name: "Freekey Muse Activation", landing_page: "GUEST_CHECKOUT", user_action: "PAY_NOW", return_url: `${url.origin}/success.html?order=${orderId}`, cancel_url: `${url.origin}/?cancelled=1` } } } }) });
      const pd = await pr.json();
      if (!pr.ok) {
        console.error("PayPal create-order API error:", {
          status: pr.status,
          response: pd,
          orderId
        });
        await env.DB.prepare("UPDATE orders SET status='failed' WHERE id=?").bind(orderId).run();
        return json({ error: pd.message || "Could not start PayPal checkout." }, 502);
      }
      await env.DB.prepare("UPDATE orders SET paypal_order_id=? WHERE id=?").bind(pd.id, orderId).run();
      const approve = pd.links?.find((x) => x.rel === "payer-action" || x.rel === "approve")?.href;
      if (!approve) return json({ error: "PayPal approval link missing." }, 502);
      return json({ approve_url: approve, order_id: orderId });
    }
    if (path === "/api/orders/capture" && method === "POST") {
      const { order_id } = await req.json();
      const order = await env.DB.prepare("SELECT * FROM orders WHERE id=?").bind(clean(order_id, 80)).first();
      if (!order) return json({ error: "Order not found." }, 404);
      if (["paid", "delivered"].includes(order.status)) {
        let saved = order.delivery_value;
        try {
          saved = JSON.parse(saved);
        } catch {
        }
        return json({ status: order.status, delivery: saved, product_id: order.product_id });
      }
      if (!order.paypal_order_id) return json({ error: "Payment order is missing." }, 400);
      const { token, base } = await paypalToken(env);
      const r = await fetch(`${base}/v2/checkout/orders/${order.paypal_order_id}/capture`, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" } });
      let d = await r.json();
      if (!r.ok && d.details?.[0]?.issue !== "ORDER_ALREADY_CAPTURED") return json({ error: "PayPal payment could not be confirmed." }, 402);
      if (!r.ok) {
        const check = await fetch(`${base}/v2/checkout/orders/${order.paypal_order_id}`, { headers: { authorization: `Bearer ${token}` } });
        d = await check.json();
      }
      const pu = d.purchase_units?.[0];
      const cap = pu?.payments?.captures?.find((item) => item.status === "COMPLETED") || pu?.payments?.captures?.[0];
      const paidAmount = cap?.amount?.value;
      const paidCurrency = cap?.amount?.currency_code;
      const expectedCents = Math.round(Number(order.amount_usd) * 100);
      const paidCents = Math.round(Number(paidAmount) * 100);
      // PayPal may omit custom_id from the capture response. The capture is
      // linked to this order by the stored PayPal order ID used above.
      const paypalOrderMatches = d.id === order.paypal_order_id;
      const returnedReference = pu?.reference_id || pu?.custom_id;
      const referenceMatches = !returnedReference || returnedReference === order.id;
      const captureValid = d.status === "COMPLETED" && cap?.status === "COMPLETED" &&
        paypalOrderMatches && referenceMatches && paidCurrency === "USD" &&
        Number.isFinite(paidCents) && paidCents === expectedCents;
      if (!captureValid) {
        console.error("PayPal capture verification mismatch:", {
          orderId: order.id,
          expectedPayPalOrderId: order.paypal_order_id,
          receivedPayPalOrderId: d.id || null,
          orderStatus: d.status || null,
          captureStatus: cap?.status || null,
          expectedAmountUsd: order.amount_usd,
          receivedAmount: paidAmount || null,
          receivedCurrency: paidCurrency || null,
          returnedReference: returnedReference || null
        });
        return json({ error: "PayPal payment details did not match this order." }, 402);
      }
      const inv = await env.DB.prepare("SELECT * FROM inventory WHERE product_id=? AND status='available' ORDER BY created_at LIMIT 1").bind(order.product_id).first();
      if (!inv) return json({ error: "Payment received, but stock is unavailable. Contact support with your order ID." }, 409);
      const product = await env.DB.prepare("SELECT name,activation_guide FROM products WHERE id=?").bind(order.product_id).first();
      const delivery = order.product_id === "temp-mail" ? { temp_email: inv.temp_email || inv.secret_value || "", inbox_url: inv.inbox_url || "", activation_guide: product?.activation_guide || "" } : { activation_url: inv.activation_url || "https://muse.freekey.my.id/", activation_code: inv.activation_code || inv.secret_value || "", activation_guide: product?.activation_guide || "" };
      const upd = await env.DB.prepare("UPDATE inventory SET status='delivered',order_id=?,delivered_at=CURRENT_TIMESTAMP WHERE id=? AND status='available'").bind(order.id, inv.id).run();
      if (!upd.meta?.changes) return json({ error: "Stock was just purchased by another customer. Contact support." }, 409);
      await env.DB.prepare("UPDATE orders SET status='delivered',inventory_id=?,delivery_value=?,paypal_capture_id=?,paid_at=CURRENT_TIMESTAMP,delivered_at=CURRENT_TIMESTAMP WHERE id=?").bind(inv.id, JSON.stringify(delivery), cap.id, order.id).run();
      try {
        await sendOrderEmails(env, order, product?.name || order.product_id, delivery);
        console.log("Order confirmation email sent:", order.id);
      } catch (emailError) {
        // Never turn a confirmed PayPal payment into a failed checkout because email delivery failed.
        console.error("Order email delivery failed:", { orderId: order.id, message: String(emailError) });
      }
      return json({ status: "delivered", delivery, product_id: order.product_id, order_id: order.id });
    }
    if (path.startsWith("/api/admin/")) {
      if (path === "/api/admin/login" && method === "POST") {
        const { password } = await req.json();
        if (!env.ADMIN_PASSWORD || !password || password !== env.ADMIN_PASSWORD) return json({ error: "Invalid admin credentials." }, 401);
        const token = b64(crypto.getRandomValues(new Uint8Array(32)));
        await env.DB.prepare("INSERT INTO admin_sessions(token_hash,expires_at) VALUES(?,?)").bind(await hash(token), Date.now() + 8 * 60 * 60 * 1e3).run();
        return json({ token });
      }
      if (!await requireAdmin(req, env)) return json({ error: "Unauthorized. Please sign in again." }, 401);
      if (path === "/api/admin/products" && method === "GET") {
        const { results } = await env.DB.prepare("SELECT * FROM products ORDER BY sort_order").all();
        return json({ products: results });
      }
      if (path === "/api/admin/products" && method === "POST") {
        const b = await req.json();
        const price = Math.max(0, Math.floor(Number(b.price_lkr) || 0));
        await env.DB.prepare("UPDATE products SET price_lkr=?,active=?,description=? WHERE id=?").bind(price, b.active ? 1 : 0, clean(b.description, 500), clean(b.id, 40)).run();
        return json({ ok: true });
      }
      if (path.startsWith("/api/admin/guides/") && method === "PUT") {
        const pid = clean(decodeURIComponent(path.split("/").pop()), 40);
        if (!["temp-mail", "own-gmail"].includes(pid)) return json({ error: "Invalid package." }, 400);
        const b = await req.json();
        await env.DB.prepare("UPDATE products SET activation_guide=? WHERE id=?").bind(clean(b.activation_guide, 5e3), pid).run();
        return json({ ok: true });
      }
      if (path === "/api/admin/inventory" && method === "GET") {
        const { results } = await env.DB.prepare("SELECT i.id,i.product_id,i.secret_value,i.temp_email,i.inbox_url,i.activation_url,i.activation_code,i.note,i.status,i.created_at,p.name FROM inventory i JOIN products p ON p.id=i.product_id ORDER BY i.created_at DESC LIMIT 300").all();
        return json({ items: results });
      }
      if (path === "/api/admin/inventory" && method === "POST") {
        const b = await req.json(), pid = clean(b.product_id, 40);
        if (pid === "temp-mail") {
          const email = clean(b.temp_email, 180), inbox = clean(b.inbox_url, 1e3);
          if (!/^\S+@\S+\.\S+$/.test(email) || !/^https?:\/\//i.test(inbox)) return json({ error: "Enter a valid temporary email and inbox URL." }, 400);
          await env.DB.prepare("INSERT INTO inventory(id,product_id,secret_value,temp_email,inbox_url,note) VALUES(?,?, '',?,?,?)").bind(id(), pid, email, inbox, clean(b.note, 200)).run();
        } else if (pid === "own-gmail") {
          const link = clean(b.activation_url, 1e3), code = clean(b.activation_code, 500);
          if (!/^https?:\/\//i.test(link) || !code) return json({ error: "Enter the activation website link and activation code." }, 400);
          await env.DB.prepare("INSERT INTO inventory(id,product_id,secret_value,activation_url,activation_code,note) VALUES(?,?, '',?,?,?)").bind(id(), pid, link, code, clean(b.note, 200)).run();
        } else return json({ error: "Select a valid package." }, 400);
        return json({ ok: true });
      }
      if (path.startsWith("/api/admin/inventory/") && method === "PUT") {
        const iid = decodeURIComponent(path.split("/").pop());
        const item = await env.DB.prepare("SELECT id,status FROM inventory WHERE id=?").bind(iid).first();
        if (!item) return json({ error: "Item not found." }, 404);
        const b = await req.json();
        if (b.status !== void 0) {
          if (!["available", "disabled"].includes(b.status)) return json({ error: "Only available or disabled status can be selected." }, 400);
          if (!["available", "disabled"].includes(item.status)) return json({ error: "Delivered or reserved stock cannot be re-enabled or changed." }, 409);
          await env.DB.prepare("UPDATE inventory SET status=? WHERE id=?").bind(b.status, iid).run();
          return json({ ok: true });
        }
        if (!["available", "disabled"].includes(item.status)) return json({ error: "Only unused stock items can be edited." }, 409);
        if (item.status !== "available" && item.status !== "disabled") return json({ error: "Only unused stock items can be edited." }, 409);
        const full = await env.DB.prepare("SELECT product_id FROM inventory WHERE id=?").bind(iid).first();
        if (full.product_id === "temp-mail") {
          const email = clean(b.temp_email, 180), inbox = clean(b.inbox_url, 1e3);
          if (!/^\S+@\S+\.\S+$/.test(email) || !/^https?:\/\//i.test(inbox)) return json({ error: "Enter a valid temporary email and inbox URL." }, 400);
          await env.DB.prepare("UPDATE inventory SET temp_email=?,inbox_url=?,note=? WHERE id=?").bind(email, inbox, clean(b.note, 200), iid).run();
        } else if (full.product_id === "own-gmail") {
          const link = clean(b.activation_url, 1e3), code = clean(b.activation_code, 500);
          if (!/^https?:\/\//i.test(link) || !code) return json({ error: "Enter the activation website link and activation code." }, 400);
          await env.DB.prepare("UPDATE inventory SET activation_url=?,activation_code=?,note=? WHERE id=?").bind(link, code, clean(b.note, 200), iid).run();
        } else return json({ error: "Unsupported package." }, 400);
        return json({ ok: true });
      }
      if (path.startsWith("/api/admin/inventory/") && method === "DELETE") {
        const iid = decodeURIComponent(path.split("/").pop());
        const item = await env.DB.prepare("SELECT status FROM inventory WHERE id=?").bind(iid).first();
        if (!item) return json({ error: "Item not found." }, 404);
        if (!["available", "disabled"].includes(item.status)) return json({ error: "Delivered or reserved inventory cannot be deleted." }, 409);
        await env.DB.prepare("DELETE FROM inventory WHERE id=?").bind(iid).run();
        return json({ ok: true });
      }
      if (path === "/api/admin/orders" && method === "GET") {
        const { results } = await env.DB.prepare("SELECT id,product_id,customer_name,customer_email,customer_whatsapp,amount_lkr,status,created_at,paid_at,delivered_at FROM orders ORDER BY created_at DESC LIMIT 300").all();
        return json({ orders: results });
      }
      if (path === "/api/admin/logout" && method === "POST") {
        const t = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
        if (t) await env.DB.prepare("DELETE FROM admin_sessions WHERE token_hash=?").bind(await hash(t)).run();
        return json({ ok: true });
      }
      return json({ error: "Not found" }, 404);
    }
    return json({ error: "Not found" }, 404);
  } catch (e) {
    console.error("Worker API error:", {
      path,
      method,
      message: String(e),
      stack: e?.stack
    });
    return json({
      error: "Server error. Check Worker logs.",
      detail: env.ENVIRONMENT === "development" ? String(e) : void 0
    }, 500);
  }
}
__name(api, "api");
var worker_default = { async fetch(req, env) {
  const url = new URL(req.url);
  if (url.pathname.startsWith("/api/")) {
    const r = await api(req, env);
    const h = new Headers(r.headers);
    Object.entries(corsHeaders).forEach(([k, v]) => h.set(k, v));
    return new Response(r.body, { status: r.status, headers: h });
  }
  return env.ASSETS.fetch(req);
} };
export {
  worker_default as default
};
//# sourceMappingURL=worker.js.map
