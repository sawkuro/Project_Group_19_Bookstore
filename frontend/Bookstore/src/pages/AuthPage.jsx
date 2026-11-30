import { useState } from "react";

export default function AuthPage({
	initialMode = "login",
	onSuccess,
	onCancel,
}) {
	const [mode, setMode] = useState(initialMode);
	const [name, setName] = useState("");
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);
	const registering = mode === "register";

	async function submit(event) {
		event.preventDefault();
		setBusy(true);
		setError("");
		try {
			const response = await fetch(
				`/api/auth/${registering ? "register" : "login"}`,
				{
					method: "POST",
					credentials: "include",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({ name, email, password }),
				},
			);
			const data = response.status === 204 ? {} : await response.json();
			if (!response.ok)
				throw new Error(data.error || "Could not sign in. Please try again.");
			await onSuccess(data.user);
		} catch (requestError) {
			setError(
				requestError.message ||
					"Could not reach the server. Check that the API is running.",
			);
		} finally {
			setBusy(false);
		}
	}

	return (
		<section className="container py-5">
			<div className="row justify-content-center">
				<div className="col-12 col-sm-10 col-md-7 col-lg-5">
					<div className="card shadow-sm border-0">
						<div className="card-body p-4 p-md-5">
							<p className="eyebrow mb-2">
								<span className="eyebrow-line" /> Your Novel Account
							</p>
							<h1 className="h2 mb-2">
								{registering ? "Create your account" : "Welcome back"}
							</h1>
							<p className="text-body-secondary mb-4">
								{registering
									? "Save your wishlist, write reviews, and more when you sign up"
									: "Sign in to see your saved books."}
							</p>
							{error && (
								<div
									className="alert alert-danger"
									role="alert"
								>
									{error}
								</div>
							)}
							<form onSubmit={submit}>
								{registering && (
									<div className="mb-3">
										<label
											className="form-label"
											htmlFor="auth-name"
										>
											Name
										</label>
										<input
											className="form-control"
											id="auth-name"
											autoComplete="name"
											value={name}
											onChange={(event) => setName(event.target.value)}
											required
											minLength={2}
											maxLength={80}
										/>
									</div>
								)}
								<div className="mb-3">
									<label
										className="form-label"
										htmlFor="auth-email"
									>
										Email
									</label>
									<input
										className="form-control"
										id="auth-email"
										type="email"
										autoComplete="email"
										value={email}
										onChange={(event) => setEmail(event.target.value)}
										required
										maxLength={254}
									/>
								</div>
								<div className="mb-4">
									<label
										className="form-label"
										htmlFor="auth-password"
									>
										Password
									</label>
									<input
										className="form-control"
										id="auth-password"
										type="password"
										autoComplete={
											registering ? "new-password" : "current-password"
										}
										value={password}
										onChange={(event) => setPassword(event.target.value)}
										required
										minLength={8}
										maxLength={128}
									/>
									<div className="form-text">Use 8–128 characters.</div>
								</div>
								<button
									className="btn btn-primary w-100"
									type="submit"
									disabled={busy}
								>
									{busy
										? "Please wait…"
										: registering
											? "Create account"
											: "Sign in"}
								</button>
							</form>
							<div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mt-3">
								<button
									className="btn btn-link p-0"
									type="button"
									onClick={() => {
										setMode(registering ? "login" : "register");
										setError("");
									}}
								>
									{registering
										? "Already have an account? Sign in"
										: "New to Novel? Create an account"}
								</button>
								<button
									className="btn btn-link p-0 text-secondary"
									type="button"
									onClick={onCancel}
								>
									Back to browsing
								</button>
							</div>
						</div>
					</div>
				</div>
			</div>
		</section>
	);
}
