/**
 * Editor retirement through the contractor access API.
 *
 * 1. Retiring and reactivating an editor
 *    Clears unfinished assignments, preserves completed attribution and contractor notes, and does
 *    not restore assignments when access is reactivated.
 */
import { describe, expect, test } from "vitest";
import { api } from "#convex/_generated/api";
import {
	adminIdentity,
	seedBooking,
	seedEditorProfile
} from "#convex/tests/insertDocumentDefaults";
import { createConvexTest } from "#convex/test.setup";

const editorTokenIdentifier = "https://clerk.example|retiring-editor";

describe("contractor retirement", () => {
	test("retiring and reactivating an editor keeps only completed attribution", async () => {
		const t = createConvexTest();
		const admin = t.withIdentity(adminIdentity);

		await seedEditorProfile(t, {
			tokenIdentifier: editorTokenIdentifier,
			displayName: "Retiring Editor",
			email: "retiring@example.com",
			totalEdits: 4,
			notes: "Keep these contractor notes"
		});

		const statuses = ["to_edit", "editing", "review", "completed"] as const;

		const bookingIds = await Promise.all(
			statuses.map((editStatus, index) =>
				seedBooking(t, {
					name: `Retirement customer ${index}`,
					phone: `040000000${index}`,
					accountName: `Retirement account ${index}`,
					email: `customer-${index}@example.com`,
					sessionStartAt: Date.parse("2030-01-10T00:00:00.000Z") + index * 60_000,
					service: "Remote Podcast",
					assignedEditorTokenIdentifier: editorTokenIdentifier,
					assignedEditorDisplayName: "Retiring Editor",
					adminNotes: "Admin handoff note",
					editorNotes: "Session-specific editor note",
					editStatus
				})
			)
		);

		await admin.mutation(api.contractors.admin.updateContractorAccess, {
			tokenIdentifier: editorTokenIdentifier,
			isActive: false
		});
		await t.finishInProgressScheduledFunctions();

		const retiredBookings = await admin.query(api.sessions.admin.listSessions, {
			paginationOpts: { cursor: null, numItems: 20 },
			view: "all"
		});

		const retiredRows = retiredBookings.page
			.filter((booking) => bookingIds.includes(booking._id))
			.toSorted((left, right) => left.sessionStartAt - right.sessionStartAt);

		const retiredContractors = await admin.query(api.contractors.admin.listContractors, {
			isActive: false,
			paginationOpts: { cursor: null, numItems: 20 }
		});

		expect(
			retiredRows.map(
				({
					assignedEditorTokenIdentifier,
					assignedEditorDisplayName,
					editStatus,
					adminNotes,
					editorNotes
				}) => ({
					assignedEditorTokenIdentifier,
					assignedEditorDisplayName,
					editStatus,
					adminNotes,
					editorNotes
				})
			)
		).toEqual([
			{
				assignedEditorTokenIdentifier: undefined,
				assignedEditorDisplayName: undefined,
				editStatus: "to_edit",
				adminNotes: "Admin handoff note",
				editorNotes: "Session-specific editor note"
			},
			{
				assignedEditorTokenIdentifier: undefined,
				assignedEditorDisplayName: undefined,
				editStatus: "editing",
				adminNotes: "Admin handoff note",
				editorNotes: "Session-specific editor note"
			},
			{
				assignedEditorTokenIdentifier: undefined,
				assignedEditorDisplayName: undefined,
				editStatus: "review",
				adminNotes: "Admin handoff note",
				editorNotes: "Session-specific editor note"
			},
			{
				assignedEditorTokenIdentifier: editorTokenIdentifier,
				assignedEditorDisplayName: "Retiring Editor",
				editStatus: "completed",
				adminNotes: "Admin handoff note",
				editorNotes: "Session-specific editor note"
			}
		]);
		expect(retiredContractors.page).toMatchObject([
			{
				tokenIdentifier: editorTokenIdentifier,
				isActive: false,
				notes: "Keep these contractor notes"
			}
		]);

		await admin.mutation(api.contractors.admin.updateContractorAccess, {
			tokenIdentifier: editorTokenIdentifier,
			isActive: true
		});
		await t.finishInProgressScheduledFunctions();

		const reactivatedBookings = await admin.query(api.sessions.admin.listSessions, {
			paginationOpts: { cursor: null, numItems: 20 },
			view: "all"
		});

		const reactivatedRows = reactivatedBookings.page
			.filter((booking) => bookingIds.includes(booking._id))
			.toSorted((left, right) => left.sessionStartAt - right.sessionStartAt);

		expect(
			reactivatedRows.map(
				({
					assignedEditorTokenIdentifier,
					assignedEditorDisplayName,
					editStatus,
					adminNotes,
					editorNotes
				}) => ({
					assignedEditorTokenIdentifier,
					assignedEditorDisplayName,
					editStatus,
					adminNotes,
					editorNotes
				})
			)
		).toEqual([
			{
				assignedEditorTokenIdentifier: undefined,
				assignedEditorDisplayName: undefined,
				editStatus: "to_edit",
				adminNotes: "Admin handoff note",
				editorNotes: "Session-specific editor note"
			},
			{
				assignedEditorTokenIdentifier: undefined,
				assignedEditorDisplayName: undefined,
				editStatus: "editing",
				adminNotes: "Admin handoff note",
				editorNotes: "Session-specific editor note"
			},
			{
				assignedEditorTokenIdentifier: undefined,
				assignedEditorDisplayName: undefined,
				editStatus: "review",
				adminNotes: "Admin handoff note",
				editorNotes: "Session-specific editor note"
			},
			{
				assignedEditorTokenIdentifier: editorTokenIdentifier,
				assignedEditorDisplayName: "Retiring Editor",
				editStatus: "completed",
				adminNotes: "Admin handoff note",
				editorNotes: "Session-specific editor note"
			}
		]);
	});
});
