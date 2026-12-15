# Security Specification & Threat Model — Rural Handicraft Sales Portal

## 1. Data Invariants
1. **User Role Integrity**: A newly created `/users/{userId}` document MUST set `role == 'customer'` and `uid == request.auth.uid`. Users cannot self-escalate to `'admin'` or modify another user's profile.
2. **PII Isolation**: `/users/{userId}` (email, phone, address) is readable only by the owning user or an admin. `/orders/{orderId}` (shipping address, phone, customer email) is readable/listable only by the customer (`customerId == uid`), an artisan involved in the order (`uid in artisanIds`), or an admin. `/artisans/{artisanId}` stores zero PII.
3. **Artisan Ownership & Active Status Gate**: A product in `/products/{productId}` can only be created by an admin or an active artisan (`exists(/artisans/{uid}) && status == 'active'`) with `artisanId == request.auth.uid`.
4. **Order Immutability & Terminal State Locking**: Order `customerId`, `items`, `artisanIds`, `totalAmount`, and `createdAt` are immutable after creation. Once an order reaches `'delivered'` or `'cancelled'`, non-admins cannot update it.
5. **Temporal Integrity**: `createdAt` and `updatedAt` must match `request.time` on creation, and `updatedAt` must match `request.time` on update.
6. **Path ID & Payload Bounds**: Every document ID must match `^[a-zA-Z0-9_-]+$` (`<= 128` chars), and every string/array field has strict min/max length bounds.

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Self-Admin Escalation on Signup**: `POST /users/{uid}` with `role: "admin"`.
2. **Shadow Field Injection on User Update**: `PATCH /users/{uid}` adding `{ isVerified: true }` or `{ role: "admin" }`.
3. **Cross-User PII Read / List**: `GET /users` or `GET /users/{otherUid}` by a non-admin customer.
4. **Artisan Impersonation on Product Create**: `POST /products/{id}` with `artisanId: "other_uid"` by a non-admin.
5. **Orphan Product Without Active Artisan Studio**: `POST /products/{id}` by a user who has no `/artisans/{uid}` document or whose studio is `'suspended'`.
6. **Product Price Tampering via Stock Update**: Customer `PATCH /products/{id}` changing `price` from `1200` to `1` alongside `stock`.
7. **Negative Stock Injection**: Customer `PATCH /products/{id}` setting `stock: -5`.
8. **Order Spoofing (Another Customer's UID)**: `POST /orders/{id}` with `customerId: "victim_uid"`.
9. **Pre-Confirmed Order Injection**: `POST /orders/{id}` with `status: "delivered"` instead of `"placed"`.
10. **Terminal State Bypass**: Customer or Artisan `PATCH /orders/{id}` updating a `'delivered'` or `'cancelled'` order back to `'placed'`.
11. **Blanket Order List Scraping**: Unauthenticated or unrelated customer `LIST /orders` without matching `customerId` or `artisanIds`.
12. **ID Poisoning / 1MB String Exhaustion**: `POST /products/{1500_char_id}` or `title` exceeding `120` chars.
