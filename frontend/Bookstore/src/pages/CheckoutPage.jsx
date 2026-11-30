import { useState } from "react";

function money(value) {
	return `$${Number(value).toFixed(2)}`;
}

export default function CheckoutPage({
	books,
	cart,
	currentUser,
	onBack,
	onPlaceOrder,
}) {
	const [shipping, setShipping] = useState({
		name: currentUser?.name || "",
		address: "",
		address2: "",
		city: "",
		region: "",
		postalCode: "",
	});
	const [error, setError] = useState("");
	const [submitting, setSubmitting] = useState(false);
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

	function updateField(event) {
		setShipping((current) => ({
			...current,
			[event.target.name]: event.target.value,
		}));
	}

	async function submitOrder(event) {
		event.preventDefault();
		if (submitting) return;
		setSubmitting(true);
		setError("");
		try {
			await onPlaceOrder(shipping);
		} catch (submitError) {
			setError(
				submitError.message ||
					"We couldn’t place your order. Please try again.",
			);
		} finally {
			setSubmitting(false);
		}
	}

	return (
		<section className="shelf-section container py-5">
			<button
				className="back-link btn btn-link px-0"
				type="button"
				onClick={onBack}
			>
				← Back to cart
			</button>
			<div className="section-heading mb-4">
				<h2>Shipping details</h2>
				<p className="text-body-secondary">
					No payment is collected. This is a sample checkout page.
				</p>
			</div>
			<div className="row g-4 align-items-start">
				<div className="col-12 col-lg-7">
					<form
						className="checkout-form card border-0 shadow-sm"
						onSubmit={submitOrder}
					>
						<div className="card-body p-4">
							<h3 className="h5 mb-3">Where should we send it?</h3>
							<div className="mb-3">
								<label
									className="form-label"
									htmlFor="shipping-name"
								>
									Full name
								</label>
								<input
									className="form-control"
									id="shipping-name"
									name="name"
									autoComplete="name"
									required
									minLength={2}
									maxLength={80}
									value={shipping.name}
									onChange={updateField}
								/>
							</div>
							<div className="mb-3">
								<label
									className="form-label"
									htmlFor="shipping-address"
								>
									Street address
								</label>
								<input
									className="form-control"
									id="shipping-address"
									name="address"
									autoComplete="address-line1"
									required
									minLength={3}
									maxLength={120}
									value={shipping.address}
									onChange={updateField}
								/>
							</div>
							<div className="mb-3">
								<label
									className="form-label"
									htmlFor="shipping-address2"
								>
									Apartment, suite, etc.{" "}
									<span className="text-body-secondary">(optional)</span>
								</label>
								<input
									className="form-control"
									id="shipping-address2"
									name="address2"
									autoComplete="address-line2"
									maxLength={120}
									value={shipping.address2}
									onChange={updateField}
								/>
							</div>
							<div className="row g-3">
								<div className="col-12 col-md-5">
									<label
										className="form-label"
										htmlFor="shipping-city"
									>
										City
									</label>
									<input
										className="form-control"
										id="shipping-city"
										name="city"
										autoComplete="address-level2"
										required
										minLength={2}
										maxLength={80}
										value={shipping.city}
										onChange={updateField}
									/>
								</div>
								<div className="col-12 col-md-4">
									<label
										className="form-label"
										htmlFor="shipping-region"
									>
										State / region
									</label>
									<input
										className="form-control"
										id="shipping-region"
										name="region"
										autoComplete="address-level1"
										required
										minLength={2}
										maxLength={60}
										value={shipping.region}
										onChange={updateField}
									/>
								</div>
								<div className="col-12 col-md-3">
									<label
										className="form-label"
										htmlFor="shipping-postal"
									>
										ZIP / postal code
									</label>
									<input
										className="form-control"
										id="shipping-postal"
										name="postalCode"
										autoComplete="postal-code"
										required
										minLength={3}
										maxLength={20}
										value={shipping.postalCode}
										onChange={updateField}
									/>
								</div>
							</div>
							{error && (
								<div
									className="alert alert-danger mt-3 mb-0"
									role="alert"
								>
									{error}
								</div>
							)}
							<button
								className="hero-cta btn btn-primary w-100 mt-4"
								type="submit"
								disabled={submitting || items.length === 0}
							>
								{submitting ? "Placing order…" : "Place order"} <span>↗</span>
							</button>
						</div>
					</form>
				</div>
				<div className="col-12 col-lg-5">
					<aside className="cart-summary card border-0 shadow-sm">
						<div className="card-body p-4">
							<h3 className="h5">Your books</h3>
							{items.map(({ book, quantity }) => (
								<div
									className="d-flex justify-content-between gap-3 py-2 border-bottom"
									key={book.id}
								>
									<span>
										{book.title}{" "}
										<span className="text-body-secondary">× {quantity}</span>
									</span>
									<span className="text-nowrap">
										{money(Number(book.price) * quantity)}
									</span>
								</div>
							))}
							<div className="d-flex justify-content-between fw-semibold pt-3">
								<span>Total</span>
								<span>{money(subtotal)}</span>
							</div>
							<p className="text-body-secondary small mt-3 mb-0">
								Signed in as {currentUser?.email}. The order is saved to your
								account.
							</p>
						</div>
					</aside>
				</div>
			</div>
		</section>
	);
}
