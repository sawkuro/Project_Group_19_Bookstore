import { useEffect, useState } from "react";

// no login yet so this is just a placeholder to pretend user 1 is signed in yay
const user_id = 1;

export default function ReviewSection({ bookId }) {
    const [myReviews, setMyReviews] = useState([]);
    const [rating, setRating] = useState(5);
    const [body, setBody] = useState("");
    const [sending, setSending] = useState(false);
    const [editing, setEditing] = useState(false);

    // grabs all the user review the backend
    function loadReviews() {
        fetch(`/api/users/${user_id}/reviews`)
            .then((res) => res.json())
            .then((data) => setMyReviews(data));
    }


    useEffect(() => {
        loadReviews();

    }, []);

    // check if user already review the book
    const existing = myReviews.find((r) => r.book_id === bookId);


    const otherReviews = myReviews.filter((r) => r.book_id !== bookId);


    function startEditing() {
        setRating(existing.rating);
        setBody(existing.body);
        setEditing(true);
    }

    async function handleSubmit(event) {
        event.preventDefault();
        if (sending) return;  // this makes sure it ignore double clicks yay
        setSending(true);

        if (existing) {

            await fetch(`/api/reviews/${existing.id}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json"},
                body: JSON.stringify({ rating: Number(rating), body: body }),
            });

        } else {
            await fetch("/api/reviews", {
                method: "post",
                headers: { "Content-Type": "application/json"},
                body: JSON.stringify({
                    user_id: user_id,
                    book_id: bookId,
                    rating: Number(rating),
                    body: body,
                }),
            });

        }

        setBody("");
        setEditing(false);
        loadReviews();
        setSending(false);
    }

    return (
        <section className="review-section">

            <h3>Reviews!</h3>

            {existing && !editing ? (
                <div>
                    <p>
                        Youve reviewd this book as: ★ {existing.rating}
                        {existing.body && ` - ${existing.body}`}
                    </p>
                    <button onClick={startEditing}>Edit Review</button>
                </div>
            )  :  (
                <form onSubmit={handleSubmit}>
                    <select
                        value={rating}
                        onChange={(e) => setRating(e.target.value)}
                    >
                        {[5, 4, 3, 2, 1].map((n) => (
                            <option key={n} value={n}>
                                {n} stars
                            </option>
                        ))}
                    </select>
                    <textarea 
                        placeholder="Write your review here!"
                        value={body}
                        onChange={(e) => setBody(e.target.value)}
                    />
                    <button type="submit" disabled={sending}>
                        {sending ? "Saving, one moment. . . . . " : "Submit Review"}
                    </button>   
                    {editing && (
                        <button type="button" onClick={() => setEditing(false)}>
                            Cancel
                        </button>
                    )} 
                </form>
            )}

            {otherReviews.length > 0 && (
                <div>
                    <h3> Your other Reviews</h3>
                    <ul>
                        {otherReviews.map((r) => (
                            <li key={r.id}>
                                {r.title}: ★ {r.rating}
                                {r.body && ` - ${r.body}`}
                            </li>
                        ))}
                    </ul>
                </div>
            )}
            
        </section>
    );
}
