function money(value) {
	return `$${Number(value).toFixed(2)}`;
}

export default function CartPage({
	books,
	cart,
	onQuantityChange,
	onRemove,
	onContinueShopping,
	onCheckout,
}) {
	const items = cart
		.map((item) => ({
			...item,
			book: books.find((book) => book.id === item.bookId),
		}))
		.filter((item) => item.book);
	const subtotal = items.reduce(
		(total, item) => total + Number(item.book.price) * item.quantity,
		0,
	);

	return (
		<section className="shelf-section container py-5">
			<div className="section-heading d-flex justify-content-between align-items-end flex-wrap gap-3 mb-4">
				<div>
					<span className="eyebrow">
						<span className="eyebrow-line" /> Your Cart
					</span>
				</div>
				<button
					className="text-button"
					type="button"
					onClick={onContinueShopping}
				>
					← Keep browsing
				</button>
			</div>

			{items.length === 0 ? (
				<div className="empty-state">
					<span className="empty-heart">♡</span>
					<h3>Your cart is waiting for a story.</h3>
					<p>Add a book from the catalogue and it’ll be here at checkout.</p>
					<button
						className="hero-cta btn btn-primary"
						type="button"
						onClick={onContinueShopping}
					>
						Find a book <span>↗</span>
					</button>
				</div>
			) : (
				<div className="row g-4 align-items-start">
					<div className="col-12 col-lg-8">
						<div className="cart-items">
							{items.map(({ book, quantity }) => (
								<article
									className="cart-item"
									key={book.id}
								>
									<div className="flex-grow-1">
										<span className="book-genre">{book.genre}</span>
										<h3 className="h5 mb-1">{book.title}</h3>
										<p className="book-author mb-2">by {book.author}</p>
										<button
											className="text-button small"
											type="button"
											onClick={() => onRemove(book.id)}
										>
											Remove
										</button>
									</div>
									<div
										className="cart-quantity"
										aria-label={`Quantity of ${book.title}`}
									>
										<button
											type="button"
											className="quantity-button"
											aria-label="Decrease quantity"
											disabled={quantity <= 1}
											onClick={() => onQuantityChange(book.id, quantity - 1)}
										>
											−
										</button>
										<span>{quantity}</span>
										<button
											type="button"
											className="quantity-button"
											aria-label="Increase quantity"
											disabled={quantity >= 99}
											onClick={() => onQuantityChange(book.id, quantity + 1)}
										>
											+
										</button>
									</div>
									<strong className="cart-line-total">
										{money(Number(book.price) * quantity)}
									</strong>
								</article>
							))}
						</div>
					</div>
					<div className="col-12 col-lg-4">
						<aside className="cart-summary card border-0 shadow-sm">
							<div className="card-body p-4">
								<h3 className="h5">Order summary</h3>
								<div className="d-flex justify-content-between py-3 border-bottom">
									<span>Subtotal</span>
									<span>{money(subtotal)}</span>
								</div>
								<p className="text-body-secondary small mt-3">
									Shipping and payment are not charged in this class project.
								</p>
								<button
									className="hero-cta btn btn-primary w-100"
									type="button"
									onClick={onCheckout}
								>
									Continue to checkout <span>↗</span>
								</button>
							</div>
						</aside>
					</div>
				</div>
			)}
		</section>
	);
}
