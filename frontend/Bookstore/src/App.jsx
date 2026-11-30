import { useEffect, useState } from "react";
import { seedBooks } from "./data/books";
import CatalogPage from "./pages/CatalogPage";
import BookDetailPage from "./pages/BookDetailPage";
import WishlistPage from "./pages/WishlistPage";
import AuthPage from "./pages/AuthPage";
import "./App.css";

function App() {
	const [books, setBooks] = useState(seedBooks);
	const [page, setPage] = useState("catalog");
	const [selectedId, setSelectedId] = useState(null);
	const [wishlist, setWishlist] = useState([]);
	const [currentUser, setCurrentUser] = useState(null);
	const [authChecked, setAuthChecked] = useState(false);
	const [authReturnPage, setAuthReturnPage] = useState("catalog");
	const [notice, setNotice] = useState("");

	const [theme, setTheme] = useState(
		() => localStorage.getItem("bookshop-theme") || "light",
	);

	useEffect(() => {
		fetch("/api/books")
			.then((response) => (response.ok ? response.json() : null))
			.then((data) => {
				if (Array.isArray(data) && data.length) {
					setBooks(data.map((book) => ({
						...book,
						image: seedBooks.find((sample) => sample.id === book.id)?.image,
					})));
				}
			})
			.catch(() => {});
	}, []);

	useEffect(() => {
		let active = true;
		async function restoreSession() {
			try {
				const response = await fetch("/api/auth/me", {
					credentials: "include",
				});
				if (!response.ok) return;
				const data = await response.json();
				if (!active) return;
				setCurrentUser(data.user);
				const savedResponse = await fetch("/api/wishlist", {
					credentials: "include",
				});
				if (savedResponse.ok && active) setWishlist(await savedResponse.json());
			} catch {
				// The catalog remains browseable if the API is not running.
			} finally {
				if (active) setAuthChecked(true);
			}
		}
		restoreSession();
		return () => {
			active = false;
		};
	}, []);

	useEffect(() => {
		document.body.className = `theme-${theme}`;
		localStorage.setItem("bookshop-theme", theme);
	}, [theme]);

	function openSignIn(returnTo = page) {
		setAuthReturnPage(returnTo);
		setPage("auth");
		window.scrollTo({ top: 0, behavior: "smooth" });
	}

	async function toggleWishlist(id) {
		if (!currentUser) {
			openSignIn(page);
			setNotice("Sign in to save books to your wishlist.");
			return;
		}

		const wasSaved = wishlist.includes(id);
		try {
			const response = await fetch(
				wasSaved ? `/api/wishlist/${id}` : "/api/wishlist",
				{
					method: wasSaved ? "DELETE" : "POST",
					credentials: "include",
					headers: { "Content-Type": "application/json" },
					...(wasSaved ? {} : { body: JSON.stringify({ bookId: id }) }),
				},
			);
			if (response.status === 401) {
				setCurrentUser(null);
				setWishlist([]);
				openSignIn(page);
				return;
			}
			if (!response.ok) {
				const data = await response.json();
				throw new Error(data.error || "Could not update your wishlist.");
			}
			setWishlist((saved) =>
				wasSaved ? saved.filter((bookId) => bookId !== id) : [...saved, id],
			);
			setNotice(
				wasSaved ? "Removed from your wishlist" : "Added to your wishlist",
			);
		} catch (error) {
			setNotice(error.message || "Could not reach the server.");
		}
		window.setTimeout(() => setNotice(""), 2600);
	}

	async function handleAuthenticated(user) {
		setCurrentUser(user);
		try {
			const response = await fetch("/api/wishlist", { credentials: "include" });
			if (response.ok) setWishlist(await response.json());
		} catch {
			setWishlist([]);
		}
		setPage(authReturnPage);
		window.scrollTo({ top: 0, behavior: "smooth" });
	}

	async function logOut() {
		const stayOnBookDetails = page === "detail";
		try {
			const response = await fetch("/api/auth/logout", {
				method: "POST",
				credentials: "include",
			});
			if (!response.ok)
				throw new Error("Could not sign out. Please try again.");
			setCurrentUser(null);
			setWishlist([]);
			setNotice("You are signed out.");
			if (stayOnBookDetails) {
				setPage("detail");
				window.scrollTo({ top: 0, behavior: "smooth" });
			} else {
				navigate("catalog");
			}
		} catch (error) {
			setNotice(error.message || "Could not reach the server.");
		}
		window.setTimeout(() => setNotice(""), 2600);
	}

	function navigate(nextPage) {
		if (nextPage === "wishlist" && !currentUser) {
			openSignIn("wishlist");
			return;
		}
		setPage(nextPage);
		if (nextPage !== "detail") setSelectedId(null);
		window.scrollTo({ top: 0, behavior: "smooth" });
	}

	function openBook(id) {
		setSelectedId(id);
		navigate("detail");
	}

	const selectedBook = books.find((book) => book.id === selectedId);

	return (
		<div className={`app-shell min-vh-100 d-flex flex-column`}>
			<div className="announcement text-center py-2">
				<span className="announcement-arrow">✦</span> Find your next chapter{" "}
				<span className="announcement-arrow">✦</span>
			</div>
			<header className="site-header container-fluid py-3">
				<div className="row align-items-center">
					<div className="col">
						<button
							className="wordmark"
							onClick={() => navigate("catalog")}
							aria-label="Novel home"
						>
							<span className="wordmark-icon">n</span>
							<span>
								novel<span className="wordmark-period">.</span>
							</span>
						</button>
					</div>
					<nav
						className="main-nav col-auto d-flex gap-3"
						aria-label="Main navigation"
					>
						<button
							className={page === "catalog" ? "nav-active" : ""}
							onClick={() => navigate("catalog")}
						>
							Discover
						</button>
						<button
							className={page === "wishlist" ? "nav-active" : ""}
							disabled={!authChecked}
							onClick={() => navigate("wishlist")}
						>
							Wishlist <span className="nav-count">{wishlist.length}</span>
						</button>

						<select
							className="theme-select"
							value={theme}
							onChange={(e) => setTheme(e.target.value)}
						>
							<option value="light">Light Mode</option>

							<option value="dark">Dark Mode</option>
							<option value="fantasy">Fantasy</option>
							<option value="library">Library</option>
						</select>
					</nav>
					<div className="col d-flex justify-content-end">
						<button
							className="header-note"
							onClick={() => (currentUser ? logOut() : openSignIn("catalog"))}
							aria-label={currentUser ? "Sign out" : "Sign in"}
						>
							<span>
								{currentUser ? `Sign out ${currentUser.name}` : "Sign in"}
							</span>
						</button>
					</div>
				</div>
			</header>
			<main className="flex-grow-1">
				{page === "catalog" && (
					<CatalogPage
						books={books}
						wishlist={wishlist}
						onOpen={openBook}
						onToggle={toggleWishlist}
					/>
				)}
				{page === "detail" && (
					<BookDetailPage
						book={selectedBook}
						wishlist={wishlist}
						currentUser={currentUser}
						authChecked={authChecked}
						onSignIn={() => openSignIn("detail")}
						onBack={() => navigate("catalog")}
						onToggle={toggleWishlist}
					/>
				)}
				{page === "wishlist" && (
					<WishlistPage
						books={books}
						wishlist={wishlist}
						onOpen={openBook}
						onToggle={toggleWishlist}
						onDiscover={() => navigate("catalog")}
					/>
				)}
				{page === "auth" && (
					<AuthPage
						onSuccess={handleAuthenticated}
						onCancel={() => {
							setPage(currentUser ? authReturnPage : "catalog");
							window.scrollTo({ top: 0, behavior: "smooth" });
						}}
					/>
				)}
			</main>
			<footer className="site-footer container-fluid py-3 mt-auto">
				<div className="row align-items-center">
					<div className="col">
						<button
							className="wordmark footer-mark"
							onClick={() => navigate("catalog")}
						>
							<span className="wordmark-icon">n</span>
							<span>
								novel<span className="wordmark-period">.</span>
							</span>
						</button>
					</div>
					<div className="col text-end">
						<span className="footer-right">Novel 2026</span>
					</div>
				</div>
			</footer>
			{notice && (
				<div
					className="toast"
					role="status"
				>
					{notice}
				</div>
			)}
		</div>
	);
}

export default App;
