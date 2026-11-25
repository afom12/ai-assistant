# TE Assistant — TradeEthiopia Group AI Agent

One AI agent for **TradeEthiopia** (marketplace and services), **TESBINN** (training) and **Enisra** (jobs). It answers in English and Amharic.

## What it can do
| Area | The agent can… |
|---|---|
| Company knowledge | Answer questions about TradeEthiopia Group, its 11 services, sister companies, TESBINN and Enisra (from the official company profiles) and show which document section it used |
| Marketplace | Search real B2B listings, compare products side by side, show product cards |
| Quotes (RFQ) | Collect details, show a summary, and submit only after the buyer confirms |
| TESBINN | Search 47 trainings and submit enrollment requests (online or physical) |
| Enisra | Register job seeker profiles and employer hiring requests |
| Services | Take consultation requests (export, expos, media, digital marketing…) |
| Follow-up | Look up request status by reference number or phone |
| Human handoff | Create a support ticket when the user wants a person (no sign-in needed) |
| Accounts | Sign in / create account. Quotes, enrollment, job profiles, hiring and consultations require sign-in; name, contact and company are filled in from the account |
| Links | Official website, page and social media buttons for every platform (`data/links.js`) |

The **Agent activity** panel shows each step live: what the AI decided, which tool it called, with what data, and how long it took.
The **Admin dashboard** (`/admin.html`) shows every lead, stats, and tool usage, with status updates and CSV export.

## Setup (Windows / Mac / Linux)
1. Install Node.js LTS from nodejs.org.
2. Open this folder in VS Code, then open a terminal: **Terminal → New Terminal**.
3. Run: `npm install`
4. Copy `.env.example` to a new file named `.env` and fill in your Gemini key and model IDs from Google AI Studio.
5. Run: `npm start`
6. Open http://localhost:3001 (chat) and http://localhost:3001/admin.html (dashboard).

**Test mode:** set `MOCK_AI=1` in `.env` to run without Gemini (scripted answers). It's useful if the free tier is busy.

## Project structure
```
server.js            API: streaming chat, sessions, admin endpoints
src/tools.js         Agent tools (what the AI can look up and do)
src/knowledge.js     Knowledge search (BM25) over knowledge/*.md
src/ai.js            Gemini client with retries and backup model
src/store.js         Saves leads and analytics (JSON files in storage/)
knowledge/           Company knowledge: tradeethiopia.md, tesbinn.md, enisra.md
data/products.js     Marketplace listings (snapshot of tradethiopia.com)
data/trainings.js    TESBINN course list
public/              Chat UI and admin dashboard
```

## Updating knowledge
Edit or add `.md` files in `knowledge/`. Each `# Heading` becomes a searchable section. Restart the server afterwards.

## Links: fill in the missing social pages
Open `data/links.js`. Websites and the handles stated in the company profiles are filled in. Fill the lines marked `TODO`
(Facebook, LinkedIn, YouTube, Telegram…) with the official page URLs. Empty values are hidden automatically.

## Accounts
`src/auth.js` stores accounts in `storage/users.json` with scrypt-hashed passwords; the AI never sees passwords.
For production, connect it to TradeEthiopia's real login (tradethiopia.com already has an `/api/auth` service) so customers use one account.

## Safety
- Requests are submitted only after the user confirms in a later message. The server enforces this, not the AI.
- No payments in chat. Input length limits and a per-session rate limit are in place.
- Set `ADMIN_KEY` in `.env` to password-protect the admin API.

## Next steps to production
1. Replace `data/products.js` with the live marketplace API (product search) and send RFQs to the real system.
2. Replace `storage/*.json` with the company database, and add CRM or email/Telegram notifications for new leads.
3. Add a Telegram bot channel using the same `/api/chat` agent.
4. Use a paid Gemini tier for reliability and data privacy.
