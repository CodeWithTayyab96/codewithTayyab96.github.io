// Supabase Edge Function: notify-inquiry
// Sends a Telegram message and/or an email when a new row with kind = 'inquiry'
// is inserted into public.portfolio_feedback.
//
// Required secrets (set whichever channel you want):
//   TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID   -> Telegram alert
//   RESEND_API_KEY, ALERT_EMAIL, ALERT_FROM -> email alert (Resend)
//   WEBHOOK_SECRET                         -> must match the x-webhook-secret header
//
// Deploy with JWT verification off because Database Webhooks do not send a
// Supabase user JWT; the shared WEBHOOK_SECRET header authenticates the hook.

type FeedbackRecord = {
  id?: string;
  kind?: string;
  name?: string | null;
  email?: string | null;
  project_type?: string | null;
  budget?: string | null;
  message?: string | null;
  created_at?: string | null;
};

type WebhookPayload = {
  type?: string;
  table?: string;
  schema?: string;
  record?: FeedbackRecord;
};

const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const alertText = (record: FeedbackRecord) => {
  const lines = [
    "New portfolio inquiry",
    `Name: ${record.name || "(not given)"}`,
    `Email: ${record.email || "(not given)"}`,
    `Project: ${record.project_type || "(not given)"}`,
    `Budget / timeline: ${record.budget || "(not given)"}`,
    "",
    record.message || "(no message)",
  ];
  return lines.join("\n");
};

async function sendTelegram(text: string) {
  const token = Deno.env.get("TELEGRAM_BOT_TOKEN");
  const chatId = Deno.env.get("TELEGRAM_CHAT_ID");
  if (!token || !chatId) return false;

  const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      disable_web_page_preview: true,
    }),
  });
  if (!response.ok) {
    throw new Error(`Telegram failed with status ${response.status}`);
  }
  return true;
}

async function sendEmail(record: FeedbackRecord, text: string) {
  const apiKey = Deno.env.get("RESEND_API_KEY");
  const to = Deno.env.get("ALERT_EMAIL");
  const from = Deno.env.get("ALERT_FROM");
  if (!apiKey || !to || !from) return false;

  const html = `<h2>New portfolio inquiry</h2>
<p><strong>Name:</strong> ${escapeHtml(record.name || "(not given)")}</p>
<p><strong>Email:</strong> ${escapeHtml(record.email || "(not given)")}</p>
<p><strong>Project:</strong> ${escapeHtml(record.project_type || "(not given)")}</p>
<p><strong>Budget / timeline:</strong> ${escapeHtml(record.budget || "(not given)")}</p>
<p style="white-space:pre-wrap">${escapeHtml(record.message || "(no message)")}</p>`;

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: to.split(",").map((address) => address.trim()).filter(Boolean),
      subject: `Portfolio inquiry: ${record.name || "New inquiry"}`,
      text,
      html,
    }),
  });
  if (!response.ok) {
    throw new Error(`Email failed with status ${response.status}`);
  }
  return true;
}

Deno.serve(async (request) => {
  if (request.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  const expectedSecret = Deno.env.get("WEBHOOK_SECRET");
  if (expectedSecret) {
    const supplied = request.headers.get("x-webhook-secret");
    if (!supplied || supplied !== expectedSecret) {
      return json({ error: "Unauthorized" }, 401);
    }
  }

  let payload: WebhookPayload;
  try {
    payload = await request.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  const record = payload.record;
  if (
    payload.type !== "INSERT" ||
    payload.table !== "portfolio_feedback" ||
    !record ||
    record.kind !== "inquiry"
  ) {
    // Non-inquiry feedback is expected to hit this webhook too; ignore it.
    return json({ skipped: true }, 200);
  }

  const text = alertText(record);
  const results = await Promise.allSettled([
    sendTelegram(text),
    sendEmail(record, text),
  ]);
  const sent = results.filter(
    (result) => result.status === "fulfilled" && result.value === true,
  ).length;
  const failures = results.filter((result) => result.status === "rejected");

  if (sent === 0) {
    if (failures.length > 0) {
      return json({ error: "Alert delivery failed" }, 502);
    }
    return json({ error: "No alert channel configured" }, 500);
  }

  return json({ ok: true, channels: sent }, 200);
});
