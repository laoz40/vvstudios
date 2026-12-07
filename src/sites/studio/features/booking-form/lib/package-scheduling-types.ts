import type { BookingService } from "#/domain/booking/catalog";
import type { FunctionReturnType } from "convex/server";
import type { api } from "#convex/_generated/api";
import type { UnexpectedError } from "#/lib/result";

export type PackageData = NonNullable<
	FunctionReturnType<typeof api.packages.scheduling.getPackageByToken>[1]
>;

export type PackageSession = PackageData["sessions"][number];

export type SavePackageBookingError =
	| NonNullable<FunctionReturnType<typeof api.packages.scheduling.createPackageSession>[0]>
	| NonNullable<FunctionReturnType<typeof api.packages.scheduling.reschedulePackageSession>[0]>
	| UnexpectedError;

export type UnschedulePackageSessionError =
	| NonNullable<FunctionReturnType<typeof api.packages.scheduling.unschedulePackageSession>[0]>
	| UnexpectedError;

export interface PackageSessionDraft {
	date: string;
	time: string;
	notes: string;
	remotePodcast: boolean;
	service: BookingService | "";
}
