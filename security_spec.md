# Security Specification - Ledger App

## Data Invariants
- An expense cannot exist without a `userId` that belongs to the authenticated user.
- All amounts must be positive numbers.
- `createdAt` and `userId` are immutable after creation.

## The Dirty Dozen Payloads
1. **Malicious Ownership**: Create an expense with a `userId` that is not mine.
2. **Ghost Update**: Update an expense I don't own.
3. **Identity Spoofing**: Change the `userId` of an existing expense to someone else.
4. **Negative Value**: Set `amount` to -100.
5. **Junk Fields**: Add `isVerified: true` to an expense document.
6. **Path Poisoning**: Create an expense with a document ID longer than 128 characters.
7. **PII Leak**: Read another user's profile info.
8. **Massive Payload**: Send a 1MB string in the `description` field.
9. **Future Date**: (Optional) Set `createdAt` to a future time (not server timestamp).
10. **Type Confusion**: Set `amount` to a string "100".
11. **Orphaned User**: Create an expense for a `userId` that doesn't have a document in `/users`.
12. **Status Bypass**: (If applicable) Update restricted fields.

## Test Suite
A `firestore.rules.test.ts` would verify these are all rejected.
