# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Customers of Pearlify, a milk tea shop in Pasay City, who pick a drink, customize it and follow the delivery, mostly from a phone. Secondary: shop staff who accept, prepare and dispatch orders from a laptop or tablet at the counter.

## Product Purpose
A school web systems project: an online ordering site plus an admin side for one milk tea shop. Success is a complete, believable demo: a customer orders, the admin moves the order along, and the customer sees it change.

## Operating Context
Runs on XAMPP (PHP) with MySQL on a Windows laptop, and is presented in class. It must work without internet, so fonts and icons are bundled.

## Capabilities and Constraints
- Static HTML pages in `HTML/`, styles in `CSS/`, scripts in `JS/`, a JSON API in `PHP/`. No framework and no build step.
- 18 drinks in four series: Classic, Premium, Oreo, Fruity. Sizes Regular and Large (+₱25). Five sweetness levels. At most two add-ons.
- At most 10 of one item and 20 drinks per order. Delivery only.
- Guests can order. Accounts earn loyalty points: ₱100 spent = 1 point, 10 points = a free drink.
- Cash on Delivery and GCash are recorded as a choice. No online payment is taken.
- Order stages: received, preparing, out for delivery, delivered, or cancelled.

## Brand Commitments
- Name: Pearlify. Logo `media/logo.png`. Orange #FF783E, cream #FFEACF, brown sugar #6F2C00.
- Lilita One for display, Onest for everything else.
- Most pages refine the original look. The home page has its own direction since 2026-12-13: real photos in brown sugar light, dark brown into orange, and no cutouts or pasted logos.

## Evidence on Hand
Drink photos, store photo and story photo in `media/`. Licensed stock photos for the home page in `media/home/`, credited in README.md: they show the kind of drink, not the shop's own cups. Original design PDFs in `Pearilify/`. No real reviews, sales figures or awards: never invent any.

## Product Principles
1. The drink photos carry the color; the interface around them stays quiet.
2. The price shown is the price charged, always worked out by the server.
3. Every status a customer sees is something the admin actually did.
