# FourthVisit — Digital Loyalty & Customer Retention SaaS

Full-stack MERN + TypeScript digital loyalty platform with a Dark Modern SaaS design system, 8 configurable loyalty card types, guest QR onboarding, anti-cheat rotating counter station, printable Counter Kit exports, automated retention campaigns, and Apple/Google Wallet adapters (with Sandbox mode).

## Tech Stack
- **Frontend:** React, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, React Hook Form + Zod, Recharts, Lucide React, `qrcode`, `jspdf`
- **Backend:** Node.js, Express, TypeScript, Mongoose (MongoDB), JWT + Refresh Sessions, Zod, BullMQ + Redis (with automatic in-process fallback when `REDIS_URL` is omitted), Multer/Storage adapter
- **Shared:** `@fourthvisit/shared` workspace with TypeScript types, Zod schemas, design tokens, and 9 category presets
- **Testing:** Vitest, React Testing Library, Supertest, `mongodb-memory-server`, Playwright

## Quick Start
1. Copy `.env.example` to `.env` and adjust connection strings / secrets as needed.
2. Start MongoDB & Redis (optional for dev; Redis falls back to in-process queue dispatch when unset):
   ```bash
   docker compose up -d
   ```
3. Install dependencies and start both API and Vite dev servers:
   ```bash
   npm install
   npm run dev
   ```
4. Build all workspaces:
   ```bash
   npm run build
   ```
5. Run automated tests:
   ```bash
   npm run test:server
   npm run test:client
   ```

## Wallet & Integration Modes
- **Apple Wallet PassKit & Google Wallet:** Automatically operate in clearly labeled **Sandbox** mode until production PassKit certificates (`APPLE_PASS_TYPE_ID`, `APPLE_TEAM_ID`, `APPLE_PASS_CERT_BASE64`, `APPLE_WWDR_CERT_BASE64`) or Google Wallet service-account credentials (`GOOGLE_WALLET_ISSUER_ID`, `GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_WALLET_PRIVATE_KEY`) are provided. Passes have not been real-device tested without those credentials.
- **Notifications:** Wallet Lock-Screen and Email adapters are active; WhatsApp displays as unsupported unless an external Business Solution Provider is configured.
- **API Reference:** See [docs/API.md](docs/API.md).
