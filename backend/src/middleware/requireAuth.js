import { createHash } from "node:crypto";

export const SESSION_COOKIE = "novel_session";

export function getSessionToken(request) {
	const cookies = request.headers.cookie?.split(";") ?? [];
	const cookie = cookies.map((part) => part.trim()).find((part) => part.startsWith(`${SESSION_COOKIE}=`));
	return cookie ? cookie.slice(SESSION_COOKIE.length + 1) : null;
}

export function hashSessionToken(token) {
	return createHash("sha256").update(token).digest("hex");
}

export function createRequireAuth(pool) {
	return async function requireAuth(request, response, next) {
		if (!pool) {
			return response.status(503).json({
				error: "Database is not configured. Set DATABASE_URL in backend/.env.",
			});
		}

		const token = getSessionToken(request);
		if (!token) return response.status(401).json({ error: "Please sign in to continue." });

		try {
			const result = await pool.query(
				`SELECT users.id, users.name, users.email, users.created_at
				 FROM sessions
				 JOIN users ON users.id = sessions.user_id
				 WHERE sessions.token_hash = $1 AND sessions.expires_at > NOW()`,
				[hashSessionToken(token)],
			);
			if (!result.rowCount) {
				return response.status(401).json({ error: "Your session has expired. Please sign in again." });
			}

			const row = result.rows[0];
			request.user = { id: row.id, name: row.name, email: row.email, createdAt: row.created_at };
			request.sessionTokenHash = hashSessionToken(token);
			next();
		} catch (error) {
			next(error);
		}
	};
}
