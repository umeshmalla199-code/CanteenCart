# Canteen Cart • AGENTIX 2K26

Campus ordering without the queue. Two portals, one shared cart and a QR-based handover.

## Run locally
Python 3.11+:
```sh
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
# Set DEMO_ADMIN_PASSWORD securely in your shell environment before starting.
uvicorn backend.main:app --reload
```
Visit http://localhost:8000. Use **Explore as a demo student**, or register with a demo email. For the staff account, set your own strong DEMO_ADMIN_PASSWORD environment variable before the first launch, then sign in as admin@canteen.demo. No password is provided in this repository.

## Features
- 34 independently stocked products, including fresh/packaged snacks, stationery, noodles, rice, biryani, meals, Manchuria and juices.
- Responsive, food-delivery-style menu; locally generated vector dish illustrations; Three.js shelf scene and accessible 2D fallback; pointer effects with reduced-motion support.
- Student and staff authentication using server-side salted PBKDF2 passwords and hashed session tokens.
- One simulated checkout, idempotent payment confirmation and unique QR/Order ID; independent prepared-item requests and shareable station queue.
- Staff order lookup, supported-browser QR camera scanning with manual fallback, item-wise preparation/collection, inventory and price CRUD, counter orders, station capacity, sales and refund reporting.
- Instant items skip prep queue. Prepared items have station-specific tokens and workload ETA. Eligible refunds before collection restore stock; fresh and prepared items non-refundable unless an authorized exception.
- Live updates via periodic backend polling, not Supabase Realtime subscriptions. No actual payments or external card data.

## Data and deployment
Local uses SQLite. Hosted mode uses a **dedicated** Supabase Postgres project and least-privilege DB role; never put the database URL or staff credentials in the client or Git. Apply backend/schema.postgres.sql for a new database, create restricted app role with schema grants and matching policies; set DATABASE_URL and DEMO_ADMIN_PASSWORD in the hosting service's confidential environment. A database pooler session connection is recommended if the host cannot reach the direct IPv6 endpoint. Set ALLOWED_ORIGINS to the actual frontend origin. Render Free blueprint is included; FastAPI can also serve the complete UI on Vercel. Use only non-commercial free hosting and be aware of cold starts, free quotas, and prototype limits. No claim of real payment processing or production-grade reliability.

## Demo
1. Student opens food menu and 3D mini-mart; adds chips, samosa, noodles and juice.
2. Simulates payment; show order ID, QR, instant pickup and prepared-item station/ETA.
3. Admin finds paid order by QR/ID, collects ready snacks; adds walk-in, updates preparation.
4. Student sees status changes; collect remaining items; demo an eligible refund and reports.

## Focused smoke check
With a fresh local DB and the server running on port 8765, run `python tests/smoke.py` (requires httpx). Checks mixed checkout, duplicate prevention, QR, shared queue, authorization, refunds and item collection.

Prototype only: don't use real student or transaction data without a production security review.
