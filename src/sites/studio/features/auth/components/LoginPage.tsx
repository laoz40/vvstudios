import { SignIn, SignUp, useAuth } from "@clerk/clerk-react";
import { Link, Navigate } from "@tanstack/react-router";
import { Image } from "@unpic/react";

import { Card, CardContent, CardHeader } from "#/components/ui/card";
import { studioSite } from "#/config/sites";
import logoYellow from "#studio/assets/vv-logo-yellow.svg";
import { StudioLoadingState } from "#studio/components/StudioLoadingState";

const clerkAppearance = {
	variables: {
		colorBackground: "#2d2d2d",
		colorText: "#fafafa",
		colorTextSecondary: "#d0d0d0",
		colorInputBackground: "#1a1a1a",
		colorInputText: "#fafafa",
		colorPrimary: "var(--muted-foreground)",
		borderRadius: "0.5rem"
	},
	elements: {
		rootBox: "w-full",
		cardBox: "w-full shadow-none",
		card: "w-full gap-4 border-0 bg-transparent p-0 shadow-none",
		header: "hidden",
		socialButtonsBlockButton:
			"h-10 rounded-md border-border bg-secondary text-sm text-secondary-foreground hover:bg-accent",
		formButtonPrimary:
			"h-10 rounded-md bg-primary text-sm font-medium text-primary-foreground hover:bg-primary/90",
		formFieldInput:
			"h-10 rounded-md border-input bg-background text-foreground shadow-none focus:border-ring focus:ring-ring",
		formFieldLabel: "text-sm text-foreground",
		footer: "hidden",
		dividerLine: "bg-border",
		dividerText: "text-muted-foreground"
	}
};

function hasClerkInvitationTicket() {
	const ticketInSearch = new URLSearchParams(window.location.search).has("__clerk_ticket");
	const hash = window.location.hash;
	const hashQuery = hash.includes("?") ? hash.slice(hash.indexOf("?") + 1) : "";

	return ticketInSearch || new URLSearchParams(hashQuery).has("__clerk_ticket");
}

export function LoginPage() {
	const { isLoaded, userId } = useAuth();
	const isInvitationSignUp = hasClerkInvitationTicket();

	if (!isLoaded) {
		return (
			<main className="grid min-h-dvh place-items-center px-4 py-12">
				<StudioLoadingState label="Contacting security" />
			</main>
		);
	}

	if (userId) {
		return <Navigate to={studioSite.routes.dashboard} />;
	}

	return (
		<main className="login-page grid min-h-dvh place-items-center px-4 py-12">
			<Card className="w-full max-w-sm gap-5 rounded-lg border-border bg-card shadow-sm">
				<CardHeader className="justify-items-center gap-3 px-5 text-center">
					<div className="flex flex-col items-center gap-3">
						<Image
							src={logoYellow}
							alt=""
							aria-hidden
							width={36}
							height={36}
							layout="fixed"
							loading="eager"
							className="size-9 shrink-0"
						/>
						<h1 className="text-xl leading-tight font-semibold">
							{isInvitationSignUp ? "Create your account" : "Sign in to Vertigo Visuals"}
						</h1>
					</div>
					<p className="text-sm leading-6 text-muted-foreground">
						{isInvitationSignUp ? (
							"Enter your details below to finish joining."
						) : (
							<>
								Authorised access only. If you want to create a booking, please go to the{" "}
								<Link
									className="studio-accent-link"
									to={studioSite.routes.book}>
									booking page
								</Link>
								. No login is needed.
							</>
						)}
					</p>
				</CardHeader>
				<CardContent className="px-5 pb-5">
					{isInvitationSignUp ? (
						<SignUp
							routing="hash"
							forceRedirectUrl={studioSite.routes.dashboard}
							fallbackRedirectUrl={studioSite.routes.dashboard}
							appearance={clerkAppearance}
						/>
					) : (
						<SignIn
							routing="hash"
							forceRedirectUrl={studioSite.routes.dashboard}
							fallbackRedirectUrl={studioSite.routes.dashboard}
							signUpForceRedirectUrl={studioSite.routes.dashboard}
							signUpFallbackRedirectUrl={studioSite.routes.dashboard}
							appearance={clerkAppearance}
						/>
					)}
				</CardContent>
			</Card>
		</main>
	);
}
