# RTG supplier portal security operations

## MailerSend

Set `MAILERSEND_API_TOKEN`, `MAILERSEND_FROM_EMAIL`, and `MAILERSEND_FROM_NAME` only in the server environment. The application never exposes the token to the browser. Supabase Auth continues to own verification and password-reset links; MailerSend is used for application-status communications such as submission receipts.

## AES field encryption

`src/lib/server/crypto.ts` uses AES-256-GCM with a 12-byte random IV and authenticated tag. Provision `FIELD_ENCRYPTION_KEY` as a base64-encoded 32-byte secret from a KMS or managed secret store, and set `FIELD_ENCRYPTION_KEY_VERSION` for rotation. Never put this key in a `PUBLIC_*` variable or commit it to source control.

The encrypted supplier columns are additive so existing records remain compatible during migration. A production rollout should backfill ciphertext in batches, switch reads to decrypt server-side, validate the new key version, and only then remove plaintext columns under an approved retention plan.

Generate a key locally for secret provisioning (do not store the output in the repository):

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```
