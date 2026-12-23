# IndoXDPro Security Specification

## 1. Data Invariants
- All administrative writes (Redeem Codes, IP Codes, VPN Entries, Admin Accounts, Payment Settings, Payment Request approvals/rejections) require a verified Firebase Auth admin (`email_verified == true` and either the bootstrapped admin email `panelaccess379@gmail.com` or an existing active document in `/admins/{uid}`).
- `/redeemCodes/{codeId}` and `/ipCodes/{codeId}` use the normalized uppercase code as the document ID so customers on any device can verify ONLY the exact code they entered via `get` (single-doc lookup). Full-collection `list` scraping is restricted to verified admins.
- `/paymentSettings/default` is publicly readable via `get` (never `list`) so all devices receive the active QR image/URL, fee, and editable instructions. Only verified admins may create, update, or delete it.
- `/connectionRequests/{requestId}` allows validated customer creation with `createdAt == request.time` and initial status restricted to `Connected` or `Rejected`. Only verified admins may read, list, update, or delete connection requests.
- `/paymentRequests/{requestId}` and `/vpnEntries/{entryId}` are strictly admin-only.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated Redeem Code Create**: `{ code: "FREE999", balance: 99999, enabled: true }` sent by unauthenticated client -> `PERMISSION_DENIED`.
2. **Unauthenticated Redeem Code List Scrape**: `getDocs(collection(db, 'redeemCodes'))` by customer -> `PERMISSION_DENIED`.
3. **Unauthenticated IP Code List Scrape**: `getDocs(collection(db, 'ipCodes'))` by customer -> `PERMISSION_DENIED`.
4. **Shadow Field Injection on Redeem Code**: admin payload with extra `{ isSuper: true }` -> `PERMISSION_DENIED` (`hasOnly`).
5. **Email Spoof Attack**: `request.auth.token.email == 'panelaccess379@gmail.com'` with `email_verified: false` -> `PERMISSION_DENIED`.
6. **ID Poisoning**: `doc(db, 'redeemCodes', 'a'.repeat(1500))` -> `PERMISSION_DENIED` (`isValidId`).
7. **Negative Balance Poisoning**: `{ balance: -500 }` on `/redeemCodes/TEST1` -> `PERMISSION_DENIED`.
8. **Fake Timestamp on Connection Request**: `{ createdAt: new Date('2020-01-01') }` -> `PERMISSION_DENIED` (`== request.time`).
9. **Payment Settings Hijack**: non-admin updating `/paymentSettings/default` QR URL -> `PERMISSION_DENIED`.
10. **Self-Assigned Admin Escalation**: non-admin creating `/admins/{uid}` with `role: 'Super Admin'` -> `PERMISSION_DENIED`.
11. **Oversized QR Payload**: `qrImageDataUrl` > 750,000 bytes -> `PERMISSION_DENIED`.
12. **Connection Request Status Spoofing**: customer creating `/connectionRequests/req-1` with `status: 'Approved'` -> `PERMISSION_DENIED`.

## 3. Rules Verification Plan
All payloads above are enforced directly inside `firestore.rules` via `isValidId()`, `isAdmin()`, strict `hasAll`/`hasOnly` schema helpers, bounded `.size()` checks, and `request.time` timestamp validation.
