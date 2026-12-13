# Pearlify

How the shop talks about its orders. Use these words in the code, the pages and the documentation.

## Language

**Drink**: one item on the menu, with a base price and a photo. It belongs to one Series and can be taken off the menu without being deleted.
_Avoid_: product, item

**Series**: the group a Drink is shown under: Classic, Premium, Oreo or Fruity.
_Avoid_: type

**Add-on**: an extra in a Drink, such as Pearl or Pudding. A Drink has at most two.
_Avoid_: topping, sinker

**Order**: one delivery request, with its Drinks, address and payment choice. It keeps the name and price each Drink had when it was sold.
_Avoid_: transaction, purchase

**Stage**: where an Order is: received, preparing, out for delivery, delivered, or cancelled. It moves one step at a time and never backwards.
_Avoid_: status update, phase

**Customer**: a person with an account who earns Points.
_Avoid_: user, member

**Guest**: a person who orders without an account. A Guest earns no Points and follows the Order with its order number.

**Admin**: shop staff who can move Orders and edit the menu. An Admin is never also a Customer in the same account.

**Point**: earned by a Customer when an Order is delivered, 1 for every ₱100 of the final total.
_Avoid_: stamp, reward

**Free drink**: what 10 Points buy: the base price of the lowest-priced Drink in one Order. Size and Add-ons are still paid.
_Avoid_: voucher, discount
