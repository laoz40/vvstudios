import { latestClientNotes } from "#convex/sessions/lib/messages";
import type { QueryCtx } from "#convex/_generated/server";
import type { Doc, Id } from "#convex/_generated/dataModel";

interface PackageSessionSummary {
	_id: Id<"bookings">;
	date: string;
	time: string;
	sessionStartAt: number;
	notes: string;
	service: string;
	addons: Doc<"bookings">["addons"];
	googleEventId?: string;
}

export async function buildPackageTokenCustomerView(
	ctx: QueryCtx,
	packageRecord: Doc<"packages">,
	sessions: Doc<"bookings">[]
) {
	return {
		_id: packageRecord._id,
		name: packageRecord.name,
		email: packageRecord.email,
		duration: packageRecord.duration,
		addons: packageRecord.addons,
		essentialEditQuantity: packageRecord.essentialEditQuantity,
		completeEditQuantity: packageRecord.completeEditQuantity,
		clipsPackageQuantity: packageRecord.clipsPackageQuantity,
		handcraftedClipsQuantity: packageRecord.handcraftedClipsQuantity,
		packageSize: packageRecord.packageSize,
		expiresAt: packageRecord.expiresAt,
		defaultSpace: packageRecord.defaultSpace,
		sessions: await Promise.all(
			sessions.map(async (session) => {
				const mappedSession: PackageSessionSummary = {
					_id: session._id,
					date: session.date,
					time: session.time,
					sessionStartAt: session.sessionStartAt,
					notes: (await latestClientNotes(ctx, session._id)) ?? "",
					service: session.service,
					addons: session.addons
				};

				if (!session.googleEventId) {
					return mappedSession;
				}

				mappedSession.googleEventId = session.googleEventId;

				return mappedSession;
			})
		)
	};
}
