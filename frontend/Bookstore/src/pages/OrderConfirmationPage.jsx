import { useEffect, useState } from "react";

function money(value) {
	return `$${Number(value).toFixed(2)}`;
}

export default function OrderConfirmationPage({ orderId, onContinueShopping }) {
	const [order, setOrder] = useState(null);
	const [error, setError] = useState("");
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		let active = true;
		async function loadOrder() {
			try {
				const response = await fetch(`/api/orders/${orderId}`, {
					credentials: "include",
				});
				const data = await response.json().catch(() => ({}));
				if (!response.ok)
					throw new Error(data.error || "Could not load this order.");
				if (active) setOrder(data);
			} catch (loadError) {
				if (active) setError(loadError.message || "Could not load this order.");
			} finally {
				if (active) setLoading(false);
			}
		}
		loadOrder();
		return () => {
			active = false;
		};
	}, [orderId]);

	return (
		<section className="shelf-section container py-5">
			{loading ? (
				<p className="text-body-secondary">Loading your order…</p>
			) : error ? (
				<div className="empty-state">
					<h1 className="h3">We couldn’t load that order.</h1>
					<p>{error}</p>
					<button
						className="hero-cta btn btn-primary"
						type="button"
						onClick={onContinueShopping}
					>
						Back to the shelf <span>↗</span>
					</button>
				</div>
			) : (
				order && (
					<>
						<div className="order-confirmed card border-0 shadow-sm mb-4">
							<div className="card-body p-4 p-md-5 text-center">
								<span
									className="order-check"
									aria-hidden="true"
								>
									✓
								</span>
								<p className="eyebrow mb-2">
									<span className="eyebrow-line" /> ORDER #{order.id}
								</p>
								<h1 className="h2">Your next chapter is on its way.</h1>
								<p className="text-body-secondary mb-0">
									Your order has been saved to your account. No payment was
									collected.
								</p>
							</div>
						</div>
						<div className="row g-4">
							<div className="col-12 col-lg-7">
								<div className="card border-0 shadow-sm h-100">
									<div className="card-body p-4">
										<h2 className="h5">Order summary</h2>
										{order.items.map((item) => (
											<div
												className="d-flex justify-content-between gap-3 py-2 border-bottom"
												key={`${item.bookId}-${item.title}`}
											>
												<span>
													{item.title}{" "}
													<span className="text-body-secondary">
														× {item.quantity}
													</span>
												</span>
												<span className="text-nowrap">
													{money(item.unitPrice * item.quantity)}
												</span>
											</div>
										))}
										<div className="d-flex justify-content-between fw-semibold pt-3">
											<span>Total</span>
											<span>{money(order.total)}</span>
										</div>
									</div>
								</div>
							</div>
							<div className="col-12 col-lg-5">
								<div className="card border-0 shadow-sm h-100">
									<div className="card-body p-4">
										<h2 className="h5">Shipping to</h2>
										<p className="mb-1">{order.shipping.name}</p>
										<p className="mb-1">{order.shipping.address}</p>
										{order.shipping.address2 && (
											<p className="mb-1">{order.shipping.address2}</p>
										)}
										<p className="mb-1">
											{order.shipping.city}, {order.shipping.region}{" "}
											{order.shipping.postalCode}
										</p>
										<p className="mb-1">{order.shipping.country}</p>
										<p className="text-body-secondary mb-0">
											{order.shipping.email}
										</p>
									</div>
								</div>
							</div>
						</div>
						<div className="text-center mt-4">
							<button
								className="hero-cta btn btn-primary"
								type="button"
								onClick={onContinueShopping}
							>
								Back to the shelf <span>↗</span>
							</button>
						</div>
					</>
				)
			)}
		</section>
	);
}
