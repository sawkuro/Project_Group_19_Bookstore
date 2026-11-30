import { useEffect, useState } from "react";

// no login yet so this is just a placeholder to pretend user 1 is signed in yay
// const user_id = 1;

export default function ReviewSection({ bookId }) {
    const [myReviews, setMyReviews] = useState([]);
    const [rating, setRating] = useState(5);
    const [body, setBody] = useState("");
    const [sending, setSending] = useState(false);
    const [editing, setEditing] = useState(false);
    const [bookReviews, setBookReviews] = useState([]);
    

    // grabs all the user review the backend
    function loadReviews() {
        fetch(`/api/me/reviews`, { credentials: "include"})
            .then((res) => res.json())
            .then((data) => setMyReviews(Array.isArray(data) ? data : []));
    }
    function loadBookReviews() {
        fetch(`/api/books/${bookId}/reviews`)
            .then((res) => res.json())
            .then((data) => setBookReviews(Array.isArray(data) ? data : []));
    }
    


    useEffect(() => {
        loadReviews();
        loadBookReviews();

    }, [bookId]);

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

            const res = await fetch(`/api/reviews/${existing.id}`, {
                method: "PUT",
                credentials: "include",
                headers: { "Content-Type": "application/json"},
                body: JSON.stringify({ rating: Number(rating), body: body }),
            
            });
            if (!res.ok) alert("Uh oh! Could not save your review");

        } else {
            const res = await fetch("/api/reviews", {
                method: "post",
                credentials: "include",
                headers: { "Content-Type": "application/json"},
                body: JSON.stringify({
                    // user_id: user_id,
                    book_id: bookId,
                    rating: Number(rating),
                    body: body,
                }),
            });
            if (!res.ok) alert("Uh oh! Could not save your review");
            

        }

        setBody("");
        setEditing(false);
        loadReviews();
        loadBookReviews();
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
                    <button className="review-button" onClick={startEditing}>Edit review</button>
                    {/* <button onClick={startEditing}>Edit Review</button> */}
                </div>
            )  :  (
                <form className="review-form" onSubmit={handleSubmit}>
                    <select className="review-input"
                        value={rating}
                        onChange={(e) => setRating(e.target.value)}
                    >
                        {[5, 4, 3, 2, 1].map((n) => (
                            <option key={n} value={n}>
                                {n} stars
                            </option>
                        ))}
                    </select>
                    <textarea className="review-input"
                        placeholder="Write your review here!"
                        value={body}
                        onChange={(e) => setBody(e.target.value)}
                    />
                    <button className="review-button" type="submit" disabled={sending}>
                        {sending ? "Saving, one moment. . . . . " : "Submit Review"}
                    </button>   
                    {editing && (
                        <button className="review-button" type="button" onClick={() => setEditing(false)}>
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
            
            {bookReviews.length > 0 && (
                <div>
                    <h3>Community Reviews</h3>
                    <ul>
                        {bookReviews.map((r) => (
                            <li key={r.id}>
                                {r.name}: {r.rating}
                                {r.body && ` - ${r.body}`}
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </section>
    );
}
