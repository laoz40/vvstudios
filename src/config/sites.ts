const studioBasePath = "";

const parentBasePath = "/";

function withBasePath(basePath: string, path: string) {
	if (path === "/") {
		return basePath || "/";
	}

	return `${basePath}${path}`;
}

const studioPrivateRoutePrefixes = {
	packageSchedule: withBasePath(studioBasePath, "/package-schedule/"),
	reschedule: withBasePath(studioBasePath, "/reschedule/"),
	revisions: withBasePath(studioBasePath, "/revisions/")
} as const;

const studioRoutes = {
	home: withBasePath(studioBasePath, "/"),
	book: withBasePath(studioBasePath, "/book"),
	bookingComplete: withBasePath(studioBasePath, "/booking-complete"),
	packageComplete: withBasePath(studioBasePath, "/package-complete"),
	rescheduleComplete: withBasePath(studioBasePath, "/reschedule-complete"),
	bookingExpired: withBasePath(studioBasePath, "/booking-expired"),
	contact: withBasePath(studioBasePath, "/contact"),
	gallery: withBasePath(studioBasePath, "/gallery"),
	login: withBasePath(studioBasePath, "/login"),
	dashboard: withBasePath(studioBasePath, "/dashboard"),
	pricing: withBasePath(studioBasePath, "/pricing"),
	termsAndConditions: withBasePath(studioBasePath, "/terms-and-conditions"),
	privacyPolicy: withBasePath(studioBasePath, "/privacy-policy")
} as const;

export const parentSite = {
	basePath: parentBasePath,
	name: "Vertigo Visuals",
	applicationName: "Vertigo Visuals",
	appleMobileWebAppTitle: "Vertigo Visuals",
	themeColor: "#1a1a1a",
	icons: {
		icon32: "/icons/parent/favicon-32x32.png",
		icon16: "/icons/parent/favicon-16x16.png",
		shortcut: "/icons/parent/favicon.ico",
		appleTouch: "/icons/parent/apple-touch-icon.png",
		manifest: "/parent.webmanifest"
	}
} as const;

export const studioSite = {
	basePath: studioBasePath,
	name: "VV Studios",
	applicationName: "VV Studios",
	appleMobileWebAppTitle: "VV Studios",
	themeColor: "#1a1a1a",
	routes: studioRoutes,
	privateRoutePrefixes: studioPrivateRoutePrefixes,
	icons: {
		icon32: "/icons/studio/favicon-32x32.png",
		icon16: "/icons/studio/favicon-16x16.png",
		shortcut: "/icons/studio/favicon.ico",
		appleTouch: "/icons/studio/apple-touch-icon.png",
		manifest: "/studio.webmanifest"
	}
} as const;
