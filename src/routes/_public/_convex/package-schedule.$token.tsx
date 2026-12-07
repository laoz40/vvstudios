import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "convex/react";
import { api } from "#convex/_generated/api";
import { StudioLoadingState } from "#studio/components/StudioLoadingState";
import { BookingOutcomeActions } from "#studio/components/booking/BookingOutcomeActions";
import { CenteredStatusPageShell } from "#studio/components/booking/CenteredStatusPageShell";
import { PackageScheduleContent } from "#studio/features/booking-form/components/PackageScheduleContent";
import { getPackageLinkInvalidMessage } from "#studio/features/booking-form/lib/package-scheduling-errors";
import { buildNoIndexHead } from "#/lib/seo";

export const Route = createFileRoute("/_public/_convex/package-schedule/$token")({
	head: () => buildNoIndexHead("Schedule Package Sessions | VV Studios"),
	component: PackageSchedulePage
});

function PackageSchedulePage() {
	const { token } = Route.useParams();
	const packageResult = useQuery(api.packages.scheduling.getPackageByToken, { token });

	if (packageResult === undefined) {
		return (
			<CenteredStatusPageShell>
				<StudioLoadingState label="Getting your package..." />
			</CenteredStatusPageShell>
		);
	}

	const [packageError, packageData] = packageResult;

	if (packageError !== null) {
		const invalidMessage = getPackageLinkInvalidMessage(packageError);

		return (
			<CenteredStatusPageShell>
				<div>
					<h1 className="text-4xl font-semibold tracking-tight">{invalidMessage.title}</h1>
					<p className="mt-4 text-muted-foreground">{invalidMessage.description}</p>
				</div>
				<BookingOutcomeActions
					outcome="failed"
					className="mt-4"
				/>
			</CenteredStatusPageShell>
		);
	}

	return (
		<PackageScheduleContent
			key={token}
			packageData={packageData}
			token={token}
		/>
	);
}
