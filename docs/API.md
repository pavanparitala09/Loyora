# FourthVisit SaaS — REST API Documentation

Base URL: `/api`

All authenticated routes require `Authorization: Bearer <accessToken>` and tenant-scoped routes resolve the active business via `x-business-id: <businessId>` (or the user's primary owned/staff business).

## Response Envelope
Success:
```json
{ "success": true, "data": { ... } }
```
Error:
```json
{ "success": false, "error": { "code": "ERROR_CODE", "message": "Human readable message" } }
```

## Endpoint Modules

| Prefix | Purpose | Auth / RBAC |
| :--- | :--- | :--- |
| `/api/health` | Service & MongoDB health check | Public |
| `/api/auth` | Register, login, refresh, logout, sessions, verify-email, forgot/reset password | Public + Bearer |
| `/api/businesses` | List businesses, create business, onboarding, profile update, image upload | Bearer + Owner/Manager |
| `/api/locations` | Multi-location CRUD, coordinates, opening hours, location visit counts | Bearer + Tenant |
| `/api/staff` | Invite/create staff logins, role/location assignment, revoke, activity logs | Bearer + Owner/Manager |
| `/api/loyalty-programs` | CRUD & default toggle across all 8 card types (`stamp`, `spin_to_win`, `points`, `levels`, `prepaid`, `membership`, `visit_pack`, `coupon`) | Bearer + Tenant |
| `/api/customers` | Public `/public/business/:slug`, `/public/join/:slug`, `/public/card/:token`, deletion request; Merchant search/filter/profile | Public + Bearer |
| `/api/loyalty-cards` | Card actions: `redeem-stamp`, `spin`, `redeem-points`, `prepaid/topup|deduct|refund`, `visit-pack/reload` | Public Spin + Bearer |
| `/api/visits` | Public `/public/counter-checkin` (signed 20s QR), staff scan/manual visit recording with cooldown & idempotency | Public + Bearer |
| `/api/stamps` | Stamp transaction ledger & stamp issuance | Bearer + Tenant |
| `/api/points` | Points / prepaid / spin / membership / pack / coupon transaction ledger | Bearer + Tenant |
| `/api/rewards` | Reward definitions, redemption history, fulfillment | Bearer + Tenant |
| `/api/campaigns` | Segmented broadcasts, win-back overdue scan, birthday/review campaigns, quiet hours & weekly caps | Bearer + Owner/Manager |
| `/api/referrals` | Referral link attribution & dual-reward tracking | Bearer + Tenant |
| `/api/feedback` | Public rating routing (≥4★ → Google Review; <4★ → private owner inbox) | Public + Bearer |
| `/api/analytics` | MongoDB aggregations: `/overview` KPIs and `/trends` daily/weekly/monthly charts | Bearer + Tenant |
| `/api/billing` | Plan catalog, subscription status, upgrade/downgrade, cancel, payment history, HMAC `/webhook` | Public + Owner |
| `/api/wallet` | Apple Wallet PassKit & Google Wallet Save Link (Production & Sandbox modes + PassKit device registration) | Public |
| `/api/qr` | Business joining QR, rotating 20s counter check-in QR token, customer dynamic QR token | Public + Bearer |
| `/api/design-requests` | Public `/design` form submission with file uploads + `super_admin` review/status updates | Public + Super Admin |
