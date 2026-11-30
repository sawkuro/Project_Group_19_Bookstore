import "dotenv/config";
import { randomBytes } from "node:crypto";
import cors from "cors";
import express from "express";
import pg from "pg";
import { hashPassword, verifyPassword } from "./auth/passwords.js";
import {
	createRequireAuth,
	getSessionToken,
	hashSessionToken,
	SESSION_COOKIE,
} from "./middleware/requireAuth.js";

const { Pool } = pg;
const app = express();
const port = Number(process.env.PORT || 3001);
const pool = process.env.DATABASE_URL
	? new Pool({ connectionString: process.env.DATABASE_URL })
	: null;
const requireAuth = createRequireAuth(pool);
const sessionLifetimeSeconds = 60 * 60 * 24 * 7;
const allowedOrigins = (process.env.FRONTEND_ORIGIN || "http://localhost:5173")
	.split(",")
	.map((origin) => origin.trim())
	.filter(Boolean);

app.use(
	cors({
		origin(origin, callback) {
			if (!origin || allowedOrigins.includes(origin))
				return callback(null, true);
			return callback(new Error("Origin not allowed."));
		},
		credentials: true,
	}),
);
app.use(express.json({ limit: "16kb" }));

function shapeBook(row) {
	return {
		id: row.id,
		title: row.title,
		author: row.author,
		genre: row.genre,
		year: row.publication_year,
		rating: Number(row.rating),
		price: Number(row.price),
		cover: row.cover,
		description: row.description,
	};
}

function publicUser(row) {
	return {
		id: row.id,
		name: row.name,
		email: row.email,
		createdAt: row.created_at,
	};
}

function setSessionCookie(response, token) {
	const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
	response.setHeader(
		"Set-Cookie",
		`${SESSION_COOKIE}=${token}; Path=/api; HttpOnly; SameSite=Lax; Max-Age=${sessionLifetimeSeconds}${secure}`,
	);
}

function clearSessionCookie(response) {
	const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
	response.setHeader(
		"Set-Cookie",
		`${SESSION_COOKIE}=; Path=/api; HttpOnly; SameSite=Lax; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT${secure}`,
	);
}

async function createSession(userId, response) {
	const token = randomBytes(32).toString("base64url");
	const tokenHash = hashSessionToken(token);
	await pool.query(
		`INSERT INTO sessions (token_hash, user_id, expires_at)
		 VALUES ($1, $2, NOW() + INTERVAL '7 days')`,
		[tokenHash, userId],
	);
	setSessionCookie(response, token);
}

function validateCredentials(
	{ name, email, password },
	{ registering = false } = {},
) {
	const cleanName = typeof name === "string" ? name.trim() : "";
	const cleanEmail =
		typeof email === "string" ? email.trim().toLowerCase() : "";
	const validEmail =
		cleanEmail.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail);
	const validName =
		!registering || (cleanName.length >= 2 && cleanName.length <= 80);
	const validPassword =
		typeof password === "string" &&
		password.length >= 8 &&
		password.length <= 128;

	if (!validName) return { error: "Name must be between 2 and 80 characters." };
	if (!validEmail) return { error: "Enter a valid email address." };
	if (!validPassword)
		return { error: "Password must be between 8 and 128 characters." };
	return { name: cleanName, email: cleanEmail, password };
}

app.get("/api/health", (_request, response) => response.json({ status: "ok" }));

app.post("/api/auth/register", async (request, response, next) => {
	if (!pool)
		return response.status(503).json({
			error: "Database is not configured. Set DATABASE_URL in backend/.env.",
		});
	const credentials = validateCredentials(request.body ?? {}, {
		registering: true,
	});
	if (credentials.error)
		return response.status(400).json({ error: credentials.error });

	try {
		const passwordHash = await hashPassword(credentials.password);
		const result = await pool.query(
			`INSERT INTO users (name, email, password_hash)
			 VALUES ($1, $2, $3)
			 RETURNING id, name, email, created_at`,
			[credentials.name, credentials.email, passwordHash],
		);
		const user = publicUser(result.rows[0]);
		await createSession(user.id, response);
		response.status(201).json({ user });
	} catch (error) {
		if (error.code === "23505")
			return response
				.status(409)
				.json({ error: "An account with that email already exists." });
		next(error);
	}
});

app.post("/api/auth/login", async (request, response, next) => {
	if (!pool)
		return response.status(503).json({
			error: "Database is not configured. Set DATABASE_URL in backend/.env.",
		});
	const credentials = validateCredentials(request.body ?? {});
	if (credentials.error)
		return response.status(400).json({ error: credentials.error });

	try {
		const result = await pool.query(
			`SELECT id, name, email, password_hash, created_at
			 FROM users WHERE email = $1`,
			[credentials.email],
		);
		const row = result.rows[0];
		const passwordMatches = row
			? await verifyPassword(credentials.password, row.password_hash)
			: false;
		if (!passwordMatches)
			return response
				.status(401)
				.json({ error: "Email or password is incorrect." });

		await createSession(row.id, response);
		response.json({ user: publicUser(row) });
	} catch (error) {
		next(error);
	}
});

app.post("/api/auth/logout", async (request, response, next) => {
	if (!pool) {
		clearSessionCookie(response);
		return response.status(503).json({
			error: "Database is not configured. Set DATABASE_URL in backend/.env.",
		});
	}
	const token = getSessionToken(request);
	try {
		if (token)
			await pool.query("DELETE FROM sessions WHERE token_hash = $1", [
				hashSessionToken(token),
			]);
		clearSessionCookie(response);
		response.status(204).end();
	} catch (error) {
		next(error);
	}
});

app.get("/api/auth/me", requireAuth, (request, response) => {
	response.json({ user: request.user });
});

app.get("/api/books", async (request, response, next) => {
	if (!pool)
		return response.status(503).json({
			error: "Database is not configured. Set DATABASE_URL in backend/.env.",
		});
	try {
		const { q = "", genre = "" } = request.query;
		const result = await pool.query(
			`SELECT id, title, author, genre, publication_year, rating, price, cover, description
			 FROM books
			 WHERE ($1 = '' OR title ILIKE $1 OR author ILIKE $1 OR genre ILIKE $1)
			   AND ($2 = '' OR genre ILIKE $2)
			 ORDER BY id`,
			[`%${String(q).trim()}%`, String(genre).trim()],
		);
		response.json(result.rows.map(shapeBook));
	} catch (error) {
		next(error);
	}
});

app.get("/api/books/:id", async (request, response, next) => {
	if (!pool)
		return response.status(503).json({
			error: "Database is not configured. Set DATABASE_URL in backend/.env.",
		});
	const id = Number(request.params.id);
	if (!Number.isInteger(id) || id < 1)
		return response
			.status(400)
			.json({ error: "Book ID must be a positive integer." });
	try {
		const result = await pool.query(
			`SELECT id, title, author, genre, publication_year, rating, price, cover, description
			 FROM books WHERE id = $1`,
			[id],
		);
		if (!result.rowCount)
			return response.status(404).json({ error: "Book not found." });
		response.json(shapeBook(result.rows[0]));
	} catch (error) {
		next(error);
	}
});

app.get("/api/books/:id/reviews", async (request, response, next) => {
	if (!pool)
		return response.status(503).json({
			error: "Database is not configured. Set DATABASE_URL in backend/.env.",
		});
	const bookId = Number(request.params.id);
	if (!Number.isInteger(bookId) || bookId < 1)
		return response
			.status(400)
			.json({ error: "Book ID must be a positive integer." });
	try {
		const result = await pool.query(
			`SELECT reviews.id, reviews.rating, reviews.body, reviews.created_at, users.name
			 FROM reviews
			 JOIN users ON users.id = reviews.user_id
			 WHERE reviews.book_id = $1
			 ORDER BY reviews.created_at DESC`,
			[bookId],
		);
		response.json(result.rows);
	} catch (error) {
		next(error);
	}
});

app.get("/api/me/reviews", requireAuth, async (request, response, next) => {
	try {
		const result = await pool.query(
			`SELECT reviews.id, reviews.book_id, books.title, reviews.rating, reviews.body, reviews.created_at
			 FROM reviews
			 JOIN books ON books.id = reviews.book_id
			 WHERE reviews.user_id = $1
			 ORDER BY reviews.created_at DESC`,
			[request.user.id],
		);
		response.json(result.rows);
	} catch (error) {
		next(error);
	}
});

function validateReview({ rating, body = "" }) {
	const cleanRating = Number(rating);
	if (!Number.isInteger(cleanRating) || cleanRating < 1 || cleanRating > 5)
		return { error: "Choose a rating from 1 to 5 stars." };
	if (typeof body !== "string" || body.length > 2000)
		return { error: "Review text must be 2,000 characters or fewer." };
	return { rating: cleanRating, body };
}

app.post("/api/reviews", requireAuth, async (request, response, next) => {
	const bookId = Number(request.body?.book_id);
	if (!Number.isInteger(bookId) || bookId < 1)
		return response.status(400).json({ error: "A valid book ID is required." });
	const review = validateReview(request.body ?? {});
	if (review.error) return response.status(400).json({ error: review.error });
	try {
		const result = await pool.query(
			`INSERT INTO reviews (user_id, book_id, rating, body)
			 VALUES ($1, $2, $3, $4)
			 RETURNING *`,
			[request.user.id, bookId, review.rating, review.body],
		);
		response.status(201).json(result.rows[0]);
	} catch (error) {
		if (error.code === "23505")
			return response
				.status(409)
				.json({ error: "You have already reviewed this book." });
		if (error.code === "23503")
			return response.status(404).json({ error: "Book not found." });
		next(error);
	}
});

app.put(
	"/api/reviews/:reviewId",
	requireAuth,
	async (request, response, next) => {
		const reviewId = Number(request.params.reviewId);
		if (!Number.isInteger(reviewId) || reviewId < 1)
			return response
				.status(400)
				.json({ error: "Review ID must be a positive integer." });
		const review = validateReview(request.body ?? {});
		if (review.error) return response.status(400).json({ error: review.error });
		try {
			const result = await pool.query(
				`UPDATE reviews
			 SET rating = $1, body = $2, updated_at = NOW()
			 WHERE id = $3 AND user_id = $4
			 RETURNING *`,
				[review.rating, review.body, reviewId, request.user.id],
			);
			if (!result.rowCount)
				return response.status(404).json({ error: "Review not found." });
			response.json(result.rows[0]);
		} catch (error) {
			next(error);
		}
	},
);

function validateShippingDetails(details = {}) {
	const fields = {
		name: [details.name, 2, 80],
		address: [details.address, 3, 120],
		address2: [details.address2 ?? "", 0, 120],
		city: [details.city, 2, 80],
		region: [details.region, 2, 60],
		postalCode: [details.postalCode, 3, 20],
	};
	const clean = {};
	for (const [field, [value, min, max]] of Object.entries(fields)) {
		if (typeof value !== "string") return { error: `Enter a valid ${field}.` };
		clean[field] = value.trim();
		if (clean[field].length < min || clean[field].length > max)
			return { error: `Check the ${field} field and try again.` };
	}
	return { value: clean };
}

app.post("/api/orders", requireAuth, async (request, response, next) => {
	const items = request.body?.items;
	if (!Array.isArray(items) || items.length < 1 || items.length > 30)
		return response.status(400).json({
			error: "Your cart must contain between 1 and 30 different books.",
		});

	const quantities = new Map();
	for (const item of items) {
		const bookId = Number(item?.bookId);
		const quantity = Number(item?.quantity);
		if (
			!Number.isInteger(bookId) ||
			bookId < 1 ||
			!Number.isInteger(quantity) ||
			quantity < 1 ||
			quantity > 99
		)
			return response.status(400).json({
				error: "Each book needs a valid ID and a quantity from 1 to 99.",
			});
		const combinedQuantity = (quantities.get(bookId) || 0) + quantity;
		if (combinedQuantity > 99)
			return response
				.status(400)
				.json({ error: "A book quantity cannot exceed 99." });
		quantities.set(bookId, combinedQuantity);
	}

	const shipping = validateShippingDetails(request.body?.shipping);
	if (shipping.error)
		return response.status(400).json({ error: shipping.error });

	const client = await pool.connect();
	try {
		await client.query("BEGIN");
		const bookIds = [...quantities.keys()];
		const bookResult = await client.query(
			"SELECT id, title, price FROM books WHERE id = ANY($1::integer[]) FOR SHARE",
			[bookIds],
		);
		if (bookResult.rowCount !== bookIds.length) {
			await client.query("ROLLBACK");
			return response.status(404).json({
				error: "One or more books in your cart are no longer available.",
			});
		}

		const booksById = new Map(bookResult.rows.map((book) => [book.id, book]));
		const totalCents = bookIds.reduce((total, bookId) => {
			const priceCents = Math.round(Number(booksById.get(bookId).price) * 100);
			return total + priceCents * quantities.get(bookId);
		}, 0);
		const orderTotal = (totalCents / 100).toFixed(2);
		const orderResult = await client.query(
			`INSERT INTO orders (
				user_id, shipping_name, shipping_email, shipping_address, shipping_address2,
				shipping_city, shipping_region, shipping_postal_code, total
			) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
			RETURNING id`,
			[
				request.user.id,
				shipping.value.name,
				request.user.email,
				shipping.value.address,
				shipping.value.address2,
				shipping.value.city,
				shipping.value.region,
				shipping.value.postalCode,
				orderTotal,
			],
		);
		const orderId = orderResult.rows[0].id;
		for (const bookId of bookIds) {
			const book = booksById.get(bookId);
			await client.query(
				`INSERT INTO order_items (order_id, book_id, book_title, quantity, unit_price)
				 VALUES ($1, $2, $3, $4, $5)`,
				[orderId, bookId, book.title, quantities.get(bookId), book.price],
			);
		}
		await client.query("COMMIT");
		response.status(201).json({ orderId, total: orderTotal });
	} catch (error) {
		await client.query("ROLLBACK").catch(() => {});
		next(error);
	} finally {
		client.release();
	}
});

app.get(
	"/api/orders/:orderId",
	requireAuth,
	async (request, response, next) => {
		const orderId = Number(request.params.orderId);
		if (!Number.isSafeInteger(orderId) || orderId < 1)
			return response
				.status(400)
				.json({ error: "Order ID must be a positive integer." });
		try {
			const orderResult = await pool.query(
				`SELECT id, status, shipping_name, shipping_email, shipping_address,
			        shipping_address2, shipping_city, shipping_region, shipping_postal_code,
			        shipping_country, total, created_at
			 FROM orders WHERE id = $1 AND user_id = $2`,
				[orderId, request.user.id],
			);
			if (!orderResult.rowCount)
				return response.status(404).json({ error: "Order not found." });
			const itemsResult = await pool.query(
				`SELECT book_id, book_title, quantity, unit_price
			 FROM order_items WHERE order_id = $1 ORDER BY id`,
				[orderId],
			);
			const order = orderResult.rows[0];
			response.json({
				id: order.id,
				status: order.status,
				createdAt: order.created_at,
				total: Number(order.total),
				shipping: {
					name: order.shipping_name,
					email: order.shipping_email,
					address: order.shipping_address,
					address2: order.shipping_address2,
					city: order.shipping_city,
					region: order.shipping_region,
					postalCode: order.shipping_postal_code,
					country: order.shipping_country,
				},
				items: itemsResult.rows.map((item) => ({
					bookId: item.book_id,
					title: item.book_title,
					quantity: item.quantity,
					unitPrice: Number(item.unit_price),
				})),
			});
		} catch (error) {
			next(error);
		}
	},
);

app.get("/api/wishlist", requireAuth, async (request, response, next) => {
	try {
		const result = await pool.query(
			"SELECT book_id FROM wishlists WHERE user_id = $1 ORDER BY created_at DESC",
			[request.user.id],
		);
		response.json(result.rows.map((row) => row.book_id));
	} catch (error) {
		next(error);
	}
});

app.post("/api/wishlist", requireAuth, async (request, response, next) => {
	const bookId = Number(request.body?.bookId);
	if (!Number.isInteger(bookId) || bookId < 1)
		return response
			.status(400)
			.json({ error: "Book ID must be a positive integer." });
	try {
		const result = await pool.query(
			`INSERT INTO wishlists (user_id, book_id) VALUES ($1, $2)
			 ON CONFLICT (user_id, book_id) DO NOTHING RETURNING book_id`,
			[request.user.id, bookId],
		);
		if (!result.rowCount)
			return response.status(200).json({ bookId, saved: true });
		response.status(201).json({ bookId, saved: true });
	} catch (error) {
		if (error.code === "23503")
			return response.status(404).json({ error: "Book not found." });
		next(error);
	}
});

app.delete(
	"/api/wishlist/:bookId",
	requireAuth,
	async (request, response, next) => {
		const bookId = Number(request.params.bookId);
		if (!Number.isInteger(bookId) || bookId < 1)
			return response
				.status(400)
				.json({ error: "Book ID must be a positive integer." });
		try {
			await pool.query(
				"DELETE FROM wishlists WHERE user_id = $1 AND book_id = $2",
				[request.user.id, bookId],
			);
			response.status(204).end();
		} catch (error) {
			next(error);
		}
	},
);

app.use((error, _request, response, _next) => {
	if (error.message === "Origin not allowed.")
		return response
			.status(403)
			.json({ error: "This site is not allowed to access the API." });
	if (error.type === "entity.parse.failed")
		return response
			.status(400)
			.json({ error: "Request body must contain valid JSON." });
	console.error(error);
	response
		.status(500)
		.json({ error: "Something went wrong while processing the request." });
});

const server = app.listen(port, () =>
	console.log(`Bookstore API listening at http://localhost:${port}`),
);

async function shutdown() {
	server.close();
	if (pool) await pool.end();
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
