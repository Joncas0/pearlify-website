# Adding real GCash payments

**Today:** a customer can choose GCash, and the order says "GCash on delivery". It is a note for the rider. The site takes no money and never marks an order as paid.

## What is needed first

GCash does not accept payments straight from a small website. A payment provider that supports GCash does it, for example PayMongo or Xendit. The shop needs:

1. A merchant account with one provider, which asks for business documents.
2. The provider's **test** secret key and **test** webhook secret, to build and try it without real money.
3. The live keys, only after the test version works.
4. A public HTTPS address. The provider has to reach the site to confirm a payment, so this can not finish on `localhost` alone.

Keys belong in `PHP/config.php`, next to `mail` and `captcha`. They never go in the code or on GitHub.

## Where it connects

| Step | Place | Rule |
|---|---|---|
| Record | `customer_orders`, through a new migration | Add `paid_at` and the provider's payment id, which must be unique. Empty `paid_at` means not paid |
| Start | `PHP/orders.php`, after the order is saved | Ask the provider for a checkout page with the total **from the database**, then send the customer there |
| Confirm | A new `PHP/payment-webhook.php`, added to the list in `.htaccess` | The only code allowed to set `paid_at` |
| Return | `HTML/order-status.html` | Shows what the database says. Coming back from GCash proves nothing |

## Rules the webhook must follow

- Check the provider's signature with the webhook secret, using `hash_equals`, before reading anything else. Refuse old timestamps.
- Compare the paid amount and currency with the order. A different amount is not a payment for that order.
- Expect the same message more than once. The unique payment id makes the second one do nothing.
- Never trust a "success" address, a hidden field or anything else from the browser.
- Decide what happens to a paid order that is cancelled. A refund is made through the provider and recorded.
