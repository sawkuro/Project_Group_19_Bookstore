import { useEffect, useState } from "react";

async function readResponse(response) {
	const data = await response.json().catch(() => ({}));
	if (response.ok) return data;
	if (response.status === 401) {
		throw new Error("Sign in to write or edit a review.");
	}
	throw new Error(data.error || "Could not save your review. Please try again.");
}

export default function ReviewSection({ bookId, currentUser, authChecked, onSignIn }) {
	const [myReviews, setMyReviews] = useState([]);
	const [bookReviews, setBookReviews] = useState([]);
	const [rating, setRating] = useState(5);
	const [body, setBody] = useState("");
	const [sending, setSending] = useState(false);
	const [editing, setEditing] = useState(false);
	const [error, setError] = useState("");

	async function loadReviews() {
		try {
			const response = await fetch("/api/me/reviews", { credentials: "include" });
			if (!response.ok) {
				setMyReviews([]);
				return;
			}
			const reviews = await response.json();
			setMyReviews(Array.isArray(reviews) ? reviews : []);
		} catch {
			setMyReviews([]);
		}
	}

	async function loadBookReviews() {
		try {
			const response = await fetch(`/api/books/${bookId}/reviews`);
			if (!response.ok) throw new Error("Could not load community reviews.");
			const reviews = await response.json();
			setBookReviews(Array.isArray(reviews) ? reviews : []);
		} catch {
			setBookReviews([]);
		}
	}

	useEffect(() => {
		setError("");
		if (currentUser) loadReviews();
		else setMyReviews([]);
		loadBookReviews();
	}, [bookId, currentUser?.id]);

	const existing = myReviews.find((review) => review.book_id === bookId);
	const otherReviews = myReviews.filter((review) => review.book_id !== bookId);

	function startEditing() {
		setRating(existing.rating);
		setBody(existing.body || "");
		setError("");
		setEditing(true);
	}

	async function handleSubmit(event) {
		event.preventDefault();
		if (sending) return;

		setSending(true);
		setError("");
		try {
			const response = await fetch(
				existing ? `/api/reviews/${existing.id}` : "/api/reviews",
				{
					method: existing ? "PUT" : "POST",
					credentials: "include",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						...(existing ? {} : { book_id: bookId }),
						rating: Number(rating),
						body,
					}),
				},
			);

			await readResponse(response);
			setBody("");
			setRating(5);
			setEditing(false);
			await Promise.all([loadReviews(), loadBookReviews()]);
		} catch (submitError) {
			setError(submitError.message || "Could not save your review. Please try again.");
		} finally {
			setSending(false);
		}
	}

	return (
		<section className="review-section" aria-labelledby="reviews-heading">
			<h2 id="reviews-heading" className="h3">Reviews</h2>

			{!authChecked ? (
				<p className="text-body-secondary">Checking your sign-in…</p>
			) : !currentUser ? (
				<div>
					<p>Sign in to write a review or edit one you have already posted.</p>
					<button className="review-button" type="button" onClick={onSignIn}>
						Sign in to review
					</button>
				</div>
			) : existing && !editing ? (
				<div>
					<p>
						Your review: ★ {existing.rating}
						{existing.body && ` — ${existing.body}`}
					</p>
					<button className="review-button" type="button" onClick={startEditing}>
						Edit review
					</button>
				</div>
			) : (
				<form className="review-form" onSubmit={handleSubmit}>
					<label className="visually-hidden" htmlFor={`review-rating-${bookId}`}>
						Rating
					</label>
					<select
						className="review-input"
						id={`review-rating-${bookId}`}
						value={rating}
						onChange={(event) => setRating(Number(event.target.value))}
					>
						{[5, 4, 3, 2, 1].map((value) => (
							<option key={value} value={value}>{value} stars</option>
						))}
					</select>
					<label className="visually-hidden" htmlFor={`review-body-${bookId}`}>
						Review text
					</label>
					<textarea
						className="review-input"
						id={`review-body-${bookId}`}
						placeholder="Write your review here"
						value={body}
						maxLength={2000}
						onChange={(event) => setBody(event.target.value)}
					/>
					{error && (
						<div className="alert alert-danger mb-0" role="alert">
							{error}{" "}
							{error.startsWith("Sign in") && (
								<button className="btn btn-link p-0 align-baseline" type="button" onClick={onSignIn}>
									Sign in
								</button>
							)}
						</div>
					)}
					<div>
						<button className="review-button" type="submit" disabled={sending}>
							{sending ? "Saving…" : existing ? "Save changes" : "Submit review"}
						</button>
						{editing && (
							<button
								className="review-button"
								type="button"
								disabled={sending}
								onClick={() => {
									setEditing(false);
									setRating(existing.rating);
									setBody(existing.body || "");
									setError("");
								}}
							>
								Cancel
							</button>
						)}
					</div>
				</form>
			)}

			{otherReviews.length > 0 && (
				<div className="mt-4">
					<h3 className="h5">Your other reviews</h3>
					<ul>
						{otherReviews.map((review) => (
							<li key={review.id}>
								{review.title}: ★ {review.rating}
								{review.body && ` — ${review.body}`}
							</li>
						))}
					</ul>
				</div>
			)}

			{bookReviews.length > 0 && (
				<div className="mt-4">
					<h3 className="h5">Community reviews</h3>
					<ul>
						{bookReviews.map((review) => (
							<li key={review.id}>
								{review.name}: ★ {review.rating}
								{review.body && ` — ${review.body}`}
							</li>
						))}
					</ul>
				</div>
			)}
		</section>
	);
}
