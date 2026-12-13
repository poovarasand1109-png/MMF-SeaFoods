# MMF Sea Foods

React + TypeScript storefront and admin dashboard backed by Express and MongoDB.

## Customer access
- Customers can browse the catalogue and place order enquiries without creating an account or logging in.
- Customers can add products to the cart, submit their name and phone number, and view the UPI QR after placing an order.
- The cart is stored in browser localStorage so it survives a page refresh on the same browser/device.

## Admin access
- Only the administrator signs in.
- Admin can add, edit, delete products, upload product photos, update prices and stock availability, and manage orders.
- Admin-only API operations are protected by JWT authentication.

## Live catalogue updates
- The storefront refreshes catalogue data periodically from MongoDB. Admin product changes appear for customers on the next refresh cycle.
- This uses polling, not a WebSocket push connection.

## Cart and mobile improvements
- Add-to-cart gives a success toast and changes the product button to "Added to cart".
- The cart icon/count briefly animates when an item is added.
- Responsive layouts support phone, tablet and desktop widths, with touch-friendly controls and stacked checkout/payment panels on small screens.

## Setup
1. Copy `server/.env.example` to `server/.env`.
2. Fill in `MONGODB_URI`, a strong `JWT_SECRET`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`, and other required environment values.
3. From the project root run `npm install`.
4. Run `npm install --prefix server` and `npm install --prefix client`.
5. Start both apps with `npm run dev`.
6. Open `http://localhost:5173` on the development computer.

Do not rerun the seed script to apply frontend changes. Keep your existing `server/.env` and MongoDB data.

## Test on a phone over Wi-Fi
1. Connect the phone and development computer to the same Wi-Fi network.
2. On Windows, run `ipconfig` and find the computer's Wi-Fi IPv4 address.
3. Make sure Vite is started with host access (`npm run dev` runs the client with `vite --host 0.0.0.0`).
4. On the phone, open `http://YOUR_COMPUTER_IPV4:5173`.
5. If Windows Firewall prompts, allow Node.js/Vite on your Private network.

This is local-network testing only. For public access, deploy the frontend and backend, configure HTTPS, CORS, persistent image storage and production environment variables.

## UPI payment
The QR image is displayed after an order is submitted. The app does not verify UPI payments automatically. Admin must verify the transaction in the receiving bank/UPI account before marking it paid.
