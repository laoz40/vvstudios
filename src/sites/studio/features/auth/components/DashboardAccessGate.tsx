import { exhaustiveCheck } from "#/lib/result";
import { useQuery } from "convex/react";
import { api } from "#convex/_generated/api";
import { hasPermission } from "#/lib/permissions";
import { DashboardLoadingState } from "#studio/features/auth/components/DashboardLoadingState";
import { AdminDashboard } from "#studio/features/admin/components/AdminDashboard";
import { BackendAuthErrorPage } from "#studio/features/auth/components/BackendAuthErrorPage";
import { DashboardForbiddenPage } from "#studio/features/auth/components/DashboardForbiddenPage";
import { EditorDashboardShell } from "#studio/features/editor/components/EditorDashboardShell";

export function DashboardAccessGate() {
	const accessResult = useQuery(api.shared.auth.getCurrentUserAccess, {});

	if (!accessResult) {
		return <DashboardLoadingState stage="confirming-clearance" />;
	}

	const [accessError, access] = accessResult;

	if (accessError !== null) {
		const reason = accessError.reason;

		switch (reason) {
			case "NOT_AUTHENTICATED":
				return <BackendAuthErrorPage />;
			case "NOT_AUTHORIZED":
				return <DashboardForbiddenPage />;
			default:
				return exhaustiveCheck(reason);
		}
	}

	if (!hasPermission(access.permissions, "view:sessions")) {
		return <DashboardForbiddenPage />;
	}

	if (access.role === "admin") {
		return <AdminDashboard adminEditorProfile={access.editorProfile} />;
	}

	return (
		<EditorDashboardShell
			maySendDeliverables={hasPermission(access.permissions, "send:deliverables-email")}
		/>
	);
}
