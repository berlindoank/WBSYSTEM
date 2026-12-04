# Security Specification — TimbangNusa Weighbridge

## 1. Data Invariants
1. Every document in `commodities`, `contracts`, `deliveryOrders`, and `tickets` MUST belong to a verified authenticated user (`ownerId == request.auth.uid` and `request.auth.token.email_verified == true`).
2. User PII (`email`) is strictly isolated in `/users/{userId}/private/{docId}` and readable/writable only by `userId == request.auth.uid`.
3. Every `deliveryOrders` document MUST reference an existing parent `contracts` document owned by the same user (`exists()` + `get()` ownership check on create).
4. Document IDs MUST match `^[a-zA-Z0-9_\-]+$` with length `1..128`.
5. `createdAt` and `updatedAt` MUST equal `request.time` on creation; `createdAt` and `ownerId` are immutable on update, and `updatedAt` MUST equal `request.time`.
6. Once a `WeighTicket` reaches terminal status `Selesai`, core weighing fields (`firstWeightKg`, `secondWeightKg`, `brutoKg`, `taraKg`, `nettoAwalKg`, `nettoBersihKg`, `fruitGrading`) are locked; only `destinationWeightKg`, `notes`, and `updatedAt` may be updated (or by verified admin). Once `Dibatalkan`, no updates are allowed.
7. All `allow list` rules evaluate `resource.data` directly against `request.auth.uid` with zero `get()` or `exists()` calls.

## 2. The "Dirty Dozen" Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Ticket Read/Write**: `auth: null` reading or creating `/tickets/tkt-001`.
2. **Unverified Email Write**: `auth: { uid: 'u1', token: { email_verified: false } }` creating a commodity.
3. **Owner Spoofing**: Authenticated user `u1` creating a ticket with `ownerId: 'u2'`.
4. **Cross-Tenant List Scraping**: Authenticated user `u1` querying `/tickets` without `where('ownerId', '==', 'u1')`.
5. **Shadow Field Injection**: Creating a commodity with an extra undocumented field `{ ..., isAdminOverride: true }`.
6. **ID Poisoning**: Creating `/tickets/bad..id..with..1500chars` exceeding 128 chars or invalid regex.
7. **Client Timestamp Forgery**: Creating a ticket with `createdAt` set to a past client timestamp instead of `request.time`.
8. **Immutable Field Tampering**: Updating a ticket to change `ownerId` or `createdAt`.
9. **Terminal State Bypass**: Updating a `Selesai` ticket to change `nettoBersihKg` or revert `status` to `Timbang 1`.
10. **Orphaned Delivery Order**: Creating a DO referencing a non-existent `contractId` or another user's `contractId`.
11. **Value Poisoning / Type Mismatch**: Updating `destinationWeightKg` on a `Selesai` ticket with a 1MB string instead of a non-negative number.
12. **PII Cross-User Read**: Authenticated user `u1` attempting `get` on `/users/u2/private/info`.
