# Security Specification — Cia do Trigo Order Reception

## 1. Data Invariants
1. Every `Order` document must have a valid `orderId` (`^[a-zA-Z0-9_-]{1,128}$`), a verified `customerUid` matching `request.auth.uid` (unless created by staff/admin), a bounded `items` array (1..40 items), non-negative totals, valid enum `status`, `channel`, `deliveryMode`, `paymentCategory`, and server-enforced `createdAt == request.time` / `updatedAt == request.time`.
2. PII (`customerName`, `customerPhone`, `address`, `customerEmail`) inside `/orders/{orderId}` is strictly readable only by the order owner (`resource.data.customerUid == request.auth.uid`) or verified bakery staff/admin. No blanket `isSignedIn()` reads or unfiltered list queries are permitted.
3. Customers cannot accept, advance, or spoof order status (`em_preparo`, `pronto`, `saiu_entrega`, `concluido`); customers may only create an order with initial `status == 'novo'` and `channel in ['online', 'app']`, or cancel (`'cancelado'`) their own order while `status == 'novo'`.
4. Terminal order states (`concluido`, `cancelado`) are locked against non-admin mutations.
5. `storeSettings` and `menuOverrides` contain zero PII and can be read publicly, while writes are restricted exclusively to verified staff/admin.

## 2. Dirty Dozen Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated read/list on `/orders`.
2. Signed-in customer attempting `get` or `list` on `/orders` without filtering `customerUid == request.auth.uid`.
3. Customer creating an order with `customerUid` set to another user's UID (identity spoofing).
4. Customer creating an order with initial `status: 'concluido'` or `channel: 'balcao'`.
5. Customer injecting a shadow field (`isAdmin: true`, `discountOverride: 100`) on create or update.
6. Client sending a spoofed `createdAt` timestamp not equal to `request.time`.
7. Client sending an oversized `items` array (`> 40` items) or empty `items` array (`0` items).
8. Client injecting a 1.5KB junk `orderId` or string exceeding `maxLength` (`notes.size() > 500`).
9. Customer updating their order status from `novo` to `em_preparo` or `concluido`.
10. Customer updating a terminal order (`concluido` or `cancelado`) or mutating `createdAt` / `customerUid`.
11. Unverified email spoof trying to pass admin check when `request.auth.token.email_verified == false`.
12. Non-admin user writing to `/storeSettings/main`, `/menuOverrides/{itemId}`, `/staff/{uid}`, or `/admins/{uid}`.
