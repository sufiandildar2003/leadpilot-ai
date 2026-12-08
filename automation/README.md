# Lead automation with n8n

LeadPilot posts every captured lead to an n8n webhook. The included workflow:

```
Webhook ──► Verify HMAC signature & flatten ──► Append to Google Sheet ──► Is it hot? ──► Gmail alert to sales
```

## Set it up (about 10 minutes)

1. **Import**: in n8n, go to *Workflows → Import from file* and pick `n8n-leadpilot-workflow.json`.
2. **Environment variables** on your n8n instance:
   - `WEBHOOK_SECRET`: the same value as `WEBHOOK_SECRET` in LeadPilot's `.env.local`
   - `NODE_FUNCTION_ALLOW_BUILTIN=crypto`: lets the Code node verify the signature
3. **Google Sheet**: create a sheet with a tab named `Leads` and this header row:
   `createdAt | tier | score | name | email | phone | practiceName | providers | timeline | need | reasons`.
   Paste its URL into the *Append to Google Sheet* node and connect your Google credentials.
4. **Gmail**: connect Gmail credentials on *Alert sales (Gmail)* and set the recipient.
5. **Activate** the workflow, copy the webhook's **Production URL** and put it in LeadPilot's `N8N_WEBHOOK_URL`.

## Test it

```bash
BODY='{"name":"Test Lead","email":"test@clinic.com","need":"Free audit","score":60,"tier":"hot","reasons":["+30 test"],"createdAt":"2026-12-08T10:00:00.000Z","source":"leadpilot-chat"}'
SIG=$(printf '%s' "$BODY" | openssl dgst -sha256 -hmac "$WEBHOOK_SECRET" | cut -d' ' -f2)
curl -X POST "$N8N_WEBHOOK_URL" -H "Content-Type: application/json" -H "X-LeadPilot-Signature: $SIG" -d "$BODY"
```

A new row should appear in the sheet, and hot leads trigger an email.

> The signature is computed over `JSON.stringify(lead)`. n8n keeps the parsed body's key order, so the Code node can recompute and compare it.
