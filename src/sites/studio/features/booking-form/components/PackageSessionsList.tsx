import { PackageSessionListItem } from "#studio/features/booking-form/components/PackageSessionListItem";
import type { PackageData } from "#studio/features/booking-form/lib/package-scheduling-types";
import type { PackageScheduleRow } from "#studio/features/booking-form/lib/package-scheduling-rules";

export function PackageSessionsList({
	sessions,
	packageData,
	currentTimestamp,
	leadTimeMinutes
}: {
	sessions: PackageScheduleRow[];
	packageData: PackageData;
	currentTimestamp: number;
	leadTimeMinutes: number;
}) {
	return (
		<div className="mt-4 grid gap-4">
			{sessions.map((session, index) => (
				<PackageSessionListItem
					key={session.key}
					currentTimestamp={currentTimestamp}
					defaultSpace={packageData.defaultSpace}
					duration={packageData.duration}
					leadTimeMinutes={leadTimeMinutes}
					session={session}
					sessionNumber={index + 1}
				/>
			))}
		</div>
	);
}
