import { useEffect, useState } from "react";
import { seedBooks } from "./data/books";
import CatalogPage from "./pages/CatalogPage";
import BookDetailPage from "./pages/BookDetailPage";
import WishlistPage from "./pages/WishlistPage";
import AuthPage from "./pages/AuthPage";
import CartPage from "./pages/CartPage";
import CheckoutPage from "./pages/CheckoutPage";
import OrderConfirmationPage from "./pages/OrderConfirmationPage";
import "./App.css";

function loadCart(userId) {
	try {
		if (!userId) return [];
		const savedCart = JSON.parse(localStorage.getItem(`bookshop-cart-${userId}`) || "[]");
		if (!Array.isArray(savedCart)) return [];
		return savedCart.filter(
			(item) =>
				Number.isInteger(item.bookId) &&
				item.bookId > 0 &&
				Number.isInteger(item.quantity) &&
				item.quantity > 0 &&
				item.quantity <= 99,
		);
	} catch {
		return [];
	}
}

function App() {
	const [books, setBooks] = useState(seedBooks);
	const [page, setPage] = useState("catalog");
	const [selectedId, setSelectedId] = useState(null);
	const [wishlist, setWishlist] = useState([]);
	const [currentUser, setCurrentUser] = useState(null);
	const [cart, setCart] = useState([]);
	const [authChecked, setAuthChecked] = useState(false);
	const [authReturnPage, setAuthReturnPage] = useState("catalog");
	const [notice, setNotice] = useState("");
	const [orderId, setOrderId] = useState(null);

	const [theme, setTheme] = useState(
		() => localStorage.getItem("bookshop-theme") || "light",
	);

	useEffect(() => {
		fetch("/api/books")
			.then((response) => (response.ok ? response.json() : null))
			.then((data) => {
				if (Array.isArray(data) && data.length) {
					setBooks(
						data.map((book) => ({
							...book,
						image: seedBooks.find(
							(sample) => sample.title === book.title && sample.author === book.author,
						)?.image,
						})),
					);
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

	useEffect(() => {
		if (!authChecked) return;
		if (!currentUser) {
			setCart([]);
			localStorage.removeItem("bookshop-cart");
			return;
		}
		setCart(loadCart(currentUser.id));
	}, [authChecked, currentUser?.id]);

	useEffect(() => {
		if (authChecked && currentUser) {
			localStorage.setItem(`bookshop-cart-${currentUser.id}`, JSON.stringify(cart));
		}
	}, [cart, authChecked, currentUser?.id]);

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

	function addToCart(bookId) {
		const existing = cart.find((item) => item.bookId === bookId);
		if (existing?.quantity >= 99) {
			setNotice("You can add up to 99 copies of a book.");
		} else {
			setCart((current) => {
				const item = current.find((entry) => entry.bookId === bookId);
				return item
					? current.map((entry) =>
							entry.bookId === bookId
								? { ...entry, quantity: entry.quantity + 1 }
								: entry,
						)
					: [...current, { bookId, quantity: 1 }];
			});
			setNotice("Added to your cart.");
		}
		window.setTimeout(() => setNotice(""), 2400);
	}

	function changeCartQuantity(bookId, quantity) {
		setCart((current) =>
			quantity < 1
				? current.filter((item) => item.bookId !== bookId)
				: current.map((item) =>
						item.bookId === bookId
							? { ...item, quantity: Math.min(quantity, 99) }
							: item,
					),
		);
	}

	async function placeOrder(shipping) {
		const response = await fetch("/api/orders", {
			method: "POST",
			credentials: "include",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ items: cart, shipping }),
		});
		const data = await response.json().catch(() => ({}));
		if (response.status === 401) {
			setCurrentUser(null);
			openSignIn("checkout");
			throw new Error(
				"Your sign-in expired. Sign in again to place the order.",
			);
		}
		if (!response.ok)
			throw new Error(data.error || "Could not place your order.");
		setOrderId(data.orderId);
		setCart([]);
		setPage("confirmation");
		window.scrollTo({ top: 0, behavior: "smooth" });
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
			setCart([]);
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
		if ((nextPage === "wishlist" || nextPage === "checkout") && !currentUser) {
			openSignIn(nextPage);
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
	const cartCount = cart.reduce((total, item) => total + item.quantity, 0);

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
						<button
							className={
								page === "cart" || page === "checkout" ? "nav-active" : ""
							}
							onClick={() => navigate("cart")}
						>
							Cart <span className="nav-count">{cartCount}</span>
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
						onAddToCart={addToCart}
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
						onAddToCart={addToCart}
					/>
				)}
				{page === "wishlist" && (
					<WishlistPage
						books={books}
						wishlist={wishlist}
						onOpen={openBook}
						onToggle={toggleWishlist}
						onAddToCart={addToCart}
						onDiscover={() => navigate("catalog")}
					/>
				)}
				{page === "cart" && (
					<CartPage
						books={books}
						cart={cart}
						onQuantityChange={changeCartQuantity}
						onRemove={(bookId) => changeCartQuantity(bookId, 0)}
						onContinueShopping={() => navigate("catalog")}
						onCheckout={() => navigate("checkout")}
					/>
				)}
				{page === "checkout" && (
					<CheckoutPage
						books={books}
						cart={cart}
						currentUser={currentUser}
						onBack={() => navigate("cart")}
						onPlaceOrder={placeOrder}
					/>
				)}
				{page === "confirmation" && (
					<OrderConfirmationPage
						orderId={orderId}
						onContinueShopping={() => navigate("catalog")}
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
