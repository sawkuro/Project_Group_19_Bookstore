# Novel Bookstore

A PERN-stack bookstore project for CS 312. The app includes a React catalog, search and genre filters, book details, account registration and login, reviews, a wishlist, and a basic cart and checkout flow. Wishlists, reviews, and placed orders are saved to PostgreSQL for signed-in users.

## Requirements

- Node.js 20.19+ or 22.12+
- PostgreSQL 14+
- npm

## Set up PostgreSQL

Create a local database named `bookstore` (for example, with `createdb bookstore` or your PostgreSQL GUI).

Copy `backend/.env.example` to `backend/.env`, then set `DATABASE_URL` to match your local PostgreSQL username and password. `FRONTEND_ORIGIN` should match the Vite address used by your browser.

```env
PORT=3001
DATABASE_URL=postgresql://postgres:your_password@localhost:5432/bookstore
FRONTEND_ORIGIN=http://localhost:5173
```

From the `backend` directory, install dependencies and initialize the tables and sample books:

```sh
npm install
npm run db:setup
```

The schema creates sample books, users, hashed-password storage, expiring sessions, per-user wishlists and reviews, plus orders and order items. The database permits one review per user per book. It is safe to run `npm run db:setup` again after pulling schema updates.

## Run the app

Open two terminals from the repository folder.

Terminal 1, start the API:

```sh
cd backend
npm run dev
```

Terminal 2, start the React app:

```sh
cd frontend/Bookstore
npm install
npm run dev
```

Open the local URL Vite prints (usually `http://localhost:5173`). Vite forwards `/api` requests to the Express server at port 3001. If the API or database is not running, the catalog uses bundled sample books so it remains browseable; account and wishlist features require the API and database.

## API

| Method | Path                    | Result                                                                         |
| ------ | ----------------------- | ------------------------------------------------------------------------------ |
| GET    | `/api/health`           | API status                                                                     |
| GET    | `/api/books`            | List books; optional `q` and `genre` query parameters                          |
| GET    | `/api/books/:id`        | Fetch one book by ID                                                           |
| POST   | `/api/auth/register`    | Create an account and sign in                                                  |
| POST   | `/api/auth/login`       | Sign in to an account                                                          |
| POST   | `/api/auth/logout`      | Sign out and clear the session                                                 |
| GET    | `/api/auth/me`          | Get the signed-in account                                                      |
| GET    | `/api/wishlist`         | List the signed-in user's saved book IDs                                       |
| POST   | `/api/wishlist`         | Save a book (`{ "bookId": 1 }`)                                                |
| DELETE | `/api/wishlist/:bookId` | Remove a saved book                                                            |
| POST   | `/api/orders`           | Place a signed-in user's order with item IDs, quantities, and shipping details |
| GET    | `/api/orders/:orderId`  | Fetch an order and its saved item details for its owner                        |

Authentication uses an HttpOnly session cookie. Wishlist, review, and order endpoints require a signed-in account. Cart contents are kept in the browser until checkout. The server calculates the order total from current database prices and saves a snapshot of each ordered book's title and price. Checkout is for the class project and does not collect payment.

## Phase scopes

Phase 1 established the visual catalog, search, book detail pages, and basic API. Phase 2 adds accounts, account-based wishlists and reviews, and a basic order flow backed by PostgreSQL.
