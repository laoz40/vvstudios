import { EDITOR_EDIT_DUE_DAYS_AFTER_SESSION } from "#/domain/booking/editor-due";
import { Suspense, lazy, useReducer, useState, type FormEvent } from "react";
import { useAction, useMutation } from "convex/react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "#/components/ui/button";
import {
	formatRevisionDeadline,
	PAID_REVISION_PRICE_AUD,
	validateRevisionFeedbackRows
} from "#/domain/revisions/rules";
import { exhaustiveCheck, tryCatch } from "#/lib/result";
import { api } from "#convex/_generated/api";
import type { Id } from "#convex/_generated/dataModel";
import { loadBookingPaymentModal } from "#studio/features/booking-form/components/BookingModalHost";
import { RevisionRequestDialog } from "#studio/features/revisions/components/RevisionRequestDialog";
import { SubmittedRevisionsDialog } from "#studio/features/revisions/components/SubmittedRevisionsDialog";
import {
	formatClosedEditSummary,
	formatEditCardTitle,
	getSubmitRevisionErrorMessage,
	type RevisionEditCardItem
} from "#studio/features/revisions/lib/revision-errors";
import {
	createInitialRevisionFormState,
	revisionFormReducer
} from "#studio/features/revisions/lib/revision-form";

const RevisionPaymentModal = lazy(loadBookingPaymentModal);

interface ActiveRevisionCheckout {
	revisionRoundId: Id<"revisionRounds">;
	clientSecret: string;
	stripeSessionId: string;
}

type HistoryDialogState =
	| { kind: "closed" }
	| { kind: "open" }
	| { kind: "awaiting_round"; roundId: Id<"revisionRounds">; isPaymentConfirmation: boolean };

function renderEditCardHeaderContent(
	edit: RevisionEditCardItem,
	isConfirmingPayment: boolean,
	onOpenRequestDialog: () => void,
	onOpenHistoryDialog: () => void
) {
	const historyButton =
		edit.submittedRounds.length > 0 ? (
			<Button
				type="button"
				variant="outline"
				size="sm"
				className="flex-1 sm:flex-initial"
				onClick={onOpenHistoryDialog}>
				View revisions ({edit.submittedRounds.length})
			</Button>
		) : null;

	switch (edit.state.kind) {
		case "not_delivered":
			return {
				subtitle: `Usually ready in around ${EDITOR_EDIT_DUE_DAYS_AFTER_SESSION} days from your session`,
				trailing: (
					<span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-primary">
						<span
							className="size-2 shrink-0 rounded-full bg-primary"
							aria-hidden="true"
						/>
						<span>Editing in progress</span>
					</span>
				)
			};

		case "closed": {
			const hasActiveRevision = edit.submittedRounds.some((round) => round.status === "requested");

			const statusLabel = hasActiveRevision ? (
				<span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-primary">
					<span
						className="size-2 shrink-0 rounded-full bg-primary"
						aria-hidden="true"
					/>
					<span>Revision in progress</span>
				</span>
			) : (
				<span className="shrink-0 text-sm text-muted-foreground">Closed</span>
			);

			return {
				subtitle: formatClosedEditSummary(edit.state),
				trailing: historyButton ? (
					<div className="flex items-center justify-between gap-3 sm:shrink-0 sm:justify-end">
						{statusLabel}
						{historyButton}
					</div>
				) : (
					statusLabel
				)
			};
		}

		case "open_free":
		case "open_paid":
			return {
				subtitle: (
					<>
						Request changes by{" "}
						<span className="font-medium text-foreground">
							{formatRevisionDeadline(edit.state.windowEndsAt)}
						</span>
					</>
				),
				trailing: (
					<div className="flex items-center gap-2 sm:shrink-0">
						{historyButton}
						<Button
							type="button"
							size="sm"
							disabled={isConfirmingPayment}
							className="flex-1 shadow-lg shadow-primary/45 sm:flex-initial"
							onClick={onOpenRequestDialog}>
							Request revisions
						</Button>
					</div>
				)
			};

		default:
			return exhaustiveCheck(edit.state);
	}
}

export function RevisionEditCard({ token, edit }: { token: string; edit: RevisionEditCardItem }) {
	const [isRequestDialogOpen, setIsRequestDialogOpen] = useState(false);
	const [historyDialog, setHistoryDialog] = useState<HistoryDialogState>({ kind: "closed" });
	const [activeCheckout, setActiveCheckout] = useState<ActiveRevisionCheckout | null>(null);

	const [formState, dispatch] = useReducer(
		revisionFormReducer,
		undefined,
		createInitialRevisionFormState
	);

	const submitFreeRevision = useMutation(api.revisions.public.submitFreeRevisionRound);
	const createRevisionCheckout = useAction(api.revisions.payment.createRevisionCheckoutSession);
	const closeRevisionCheckout = useAction(api.revisions.payment.closeRevisionCheckoutSession);
	const title = formatEditCardTitle(edit);

	const confirmedRound =
		historyDialog.kind === "awaiting_round"
			? edit.submittedRounds.find((round) => round._id === historyDialog.roundId)
			: undefined;

	const isConfirmingPayment =
		historyDialog.kind === "awaiting_round" &&
		historyDialog.isPaymentConfirmation &&
		confirmedRound === undefined;

	const isHistoryDialogOpen = historyDialog.kind === "open" || confirmedRound !== undefined;
	const defaultExpandedRoundIds = confirmedRound !== undefined ? [confirmedRound._id] : undefined;

	async function startPaidRevisionCheckout(
		feedbackRows: ReturnType<typeof validateRevisionFeedbackRows> & { ok: true }
	) {
		void loadBookingPaymentModal();

		const [error, checkout] = await tryCatch(
			createRevisionCheckout({ token, editId: edit._id, feedbackRows: feedbackRows.rows })
		);

		dispatch({ type: "finish_submit" });

		if (error !== null) {
			toast.error(getSubmitRevisionErrorMessage(error));

			return;
		}

		setIsRequestDialogOpen(false);
		setActiveCheckout(checkout);
	}

	async function handleRequestSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();

		if (formState.submissionStatus === "submitting") return;

		const validation = validateRevisionFeedbackRows(
			formState.rows.map((row) => ({
				timestamp: row.timestamp,
				note: row.note,
				clipNumber: edit.requiresClipNumber ? row.clipNumber : undefined
			})),
			edit.requiresClipNumber
		);

		if (!validation.ok) {
			dispatch({
				type: "validation_failed",
				formError: validation.formError ?? null,
				rowErrors: validation.rowErrors
			});

			return;
		}

		dispatch({ type: "start_submit" });

		if (edit.state.kind === "open_paid") {
			await startPaidRevisionCheckout(validation);

			return;
		}

		const [error, result] = await tryCatch(
			submitFreeRevision({ token, editId: edit._id, feedbackRows: validation.rows })
		);

		if (error !== null) {
			dispatch({ type: "finish_submit" });
			toast.error(getSubmitRevisionErrorMessage(error));

			return;
		}

		dispatch({ type: "reset" });
		setIsRequestDialogOpen(false);
		setHistoryDialog({
			kind: "awaiting_round",
			roundId: result.revisionRoundId,
			isPaymentConfirmation: false
		});
		toast.success(`Revision ${result.roundNumber} requested for ${title}.`);
	}

	function markCheckoutPaymentReceived(completedRoundId: Id<"revisionRounds">) {
		setHistoryDialog({
			kind: "awaiting_round",
			roundId: completedRoundId,
			isPaymentConfirmation: true
		});
		dispatch({ type: "reset" });
		toast.success(`Payment received for ${title}. Your revision request is being confirmed.`);
	}

	async function handlePaymentModalClose() {
		if (activeCheckout === null) return;

		const closingCheckout = activeCheckout;
		setActiveCheckout(null);

		const [error, result] = await tryCatch(
			closeRevisionCheckout({
				token,
				revisionRoundId: closingCheckout.revisionRoundId,
				stripeSessionId: closingCheckout.stripeSessionId
			})
		);

		if (error !== null) {
			toast.error(
				"Could not cancel payment session. If you were charged, your revision request will appear shortly."
			);

			return;
		}

		if (result.outcome === "already_complete") {
			markCheckoutPaymentReceived(closingCheckout.revisionRoundId);
		}
	}

	function handlePaymentModalComplete() {
		if (activeCheckout === null) return;

		const completedRoundId = activeCheckout.revisionRoundId;
		setActiveCheckout(null);
		markCheckoutPaymentReceived(completedRoundId);
	}

	const header = renderEditCardHeaderContent(
		edit,
		isConfirmingPayment,
		() => setIsRequestDialogOpen(true),
		() => setHistoryDialog({ kind: "open" })
	);

	return (
		<div className="rounded-xl border border-border bg-card p-4 shadow-xl sm:p-5">
			<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
				<div className="space-y-1">
					<h3 className="text-sm font-semibold text-foreground sm:text-base">{title}</h3>
					<p className="text-sm leading-relaxed text-muted-foreground">{header.subtitle}</p>
					{isConfirmingPayment ? (
						<p className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
							<Loader2
								className="size-3.5 animate-spin"
								aria-hidden="true"
							/>
							<span>Confirming payment</span>
						</p>
					) : null}
				</div>
				{header.trailing}
			</div>

			{edit.submittedRounds.length > 0 ? (
				<SubmittedRevisionsDialog
					open={isHistoryDialogOpen}
					title={title}
					rounds={edit.submittedRounds}
					requiresClipNumber={edit.requiresClipNumber}
					defaultExpandedRoundIds={defaultExpandedRoundIds}
					onOpenChange={(open) => setHistoryDialog(open ? { kind: "open" } : { kind: "closed" })}
				/>
			) : null}

			{edit.state.kind === "open_free" || edit.state.kind === "open_paid" ? (
				<RevisionRequestDialog
					open={isRequestDialogOpen}
					title={title}
					edit={edit}
					formState={formState}
					dispatch={dispatch}
					onOpenChange={setIsRequestDialogOpen}
					onSubmit={(event) => void handleRequestSubmit(event)}
				/>
			) : null}

			{activeCheckout !== null ? (
				<Suspense fallback={null}>
					<RevisionPaymentModal
						clientSecret={activeCheckout.clientSecret}
						description={`Pay $${PAID_REVISION_PRICE_AUD} AUD (incl. GST) to request an extra revision for ${title}.`}
						onClose={() => void handlePaymentModalClose()}
						onComplete={handlePaymentModalComplete}
					/>
				</Suspense>
			) : null}
		</div>
	);
}
