# ErgosPokémonParty

Private, independently deployed card-game application: https://ergos-pokemon-party-private.pages.dev/

The production Pages project uses its own D1 database binding, `TCG_DB`. Configure `PARTY_INVITE` and `PARTY_ADMIN_INVITE` as distinct secrets (minimum 20 characters). Register Ergo using the admin invitation. Never reuse school credentials or database bindings.

Run `npm test` for regression tests. Pushes to main run tests before deploying the private application.
