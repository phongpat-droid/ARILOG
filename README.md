# ARILOG: WOD & PR Scanner

Mobile-First Global PWA for Functional Fitness, Hybrid Racing & Olympic Weightlifting athletes built with **Next.js (App Router) + Tailwind CSS + Firebase (Auth & Firestore) + Stripe + Gemini Flash API**.

## Quick Start

1. **Copy environment template:**
   ```bash
   cp .env.example .env.local
   ```
   Fill in your Firebase Client & Admin keys, `GEMINI_API_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, and multi-currency Stripe Price IDs (`THB` & `USD`).

2. **Deploy Firestore Security Rules & Composite Indexes:**
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes
   ```

3. **Seed initial VIP Invite Code (`<CODE>`, 20 uses):**
   ```bash
   npm run seed:vip -- <CODE>
   ```

4. **Run locally:**
   ```bash
   npm run dev
   ```

## Stripe Webhook Setup

Point your Stripe webhook endpoint to `https://<your-domain>/api/stripe/webhook` and subscribe to:
- `checkout.session.completed`
- `customer.subscription.updated`
- `customer.subscription.deleted`

## Play Store TWA Compliance

- Public legal routes ready for Google Play Console: `/privacy` and `/delete-account`.
- When launched inside an Android Trusted Web Activity (`android-app://` referrer or `?source=twa`), external Stripe checkout and portal buttons are automatically hidden while 7-Day Trial and VIP Invite Codes remain active.
