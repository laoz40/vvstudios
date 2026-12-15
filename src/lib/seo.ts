import { DEFAULT_BOOKING_AVAILABILITY_SETTINGS } from "#/domain/booking/availability";
import { DURATION_OPTIONS } from "#/domain/booking/catalog";
import { formatBookingPrice } from "#/domain/booking/money";
import {
	ADDON_PRICES,
	BOOKING_INVOICE_CURRENCY,
	DURATION_PRICES
} from "#/domain/booking/price-constants";
import {
	CONTACT_EMAIL,
	CONTACT_PHONE,
	INSTAGRAM_URL,
	STUDIO_POSTAL_ADDRESS
} from "#/config/contact";
import { studioSite } from "#/config/sites";

const siteUrl = "https://vertigovisuals.au";

const siteName = studioSite.name;

const defaultOgImage = "/icons/studio/android-chrome-512x512.png";

interface SeoMetadata {
	title: string;
	description: string;
	path: string;
	ogImage?: string;
}

export const seoMetadata = {
	home: {
		title: "Podcast Studio Hire Sydney | VV Studios",
		description:
			"Podcast studio hire in Sydney for creators, businesses and entrepreneurs. Record polished video podcasts at VV Studios in South West Sydney. Book a session today.",
		path: studioSite.routes.home
	},
	book: {
		title: "Book a Podcast Studio Session | VV Studios",
		description:
			"Book your podcast studio session in Sydney. Choose your recording space, session time, and select any add-ons to enhance your production.",
		path: studioSite.routes.book
	},
	contact: {
		title: "Contact VV Studios | VV Studios",
		description:
			"Contact VV Studios to plan your next podcast or video session. Reach out for studio details, bookings, and production support in Sydney.",
		path: studioSite.routes.contact
	},
	gallery: {
		title: "Podcast Studio Photos | VV Studios",
		description:
			"Browse photos of VV Studios and see the podcast sets, lighting, cameras, and recording environment available for business owners and creators in South West Sydney.",
		path: studioSite.routes.gallery
	},
	pricing: {
		title: "Podcast Studio Pricing | VV Studios",
		description:
			"View VV Studios pricing for 1, 2, and 3 hour podcast and video sessions, plus optional add-ons including 4K recording, editing, and social clips.",
		path: studioSite.routes.pricing
	},
	termsAndConditions: {
		title: "Terms & Conditions | VV Studios",
		description:
			"Read the VV Studios terms and conditions for bookings, payments, cancellations, conduct, delivery, and revisions.",
		path: studioSite.routes.termsAndConditions
	},
	privacyPolicy: {
		title: "Privacy Policy | VV Studios",
		description:
			"Read the VV Studios privacy policy to learn how booking, payment, website and contact information is collected and used.",
		path: studioSite.routes.privacyPolicy
	}
} as const satisfies Record<string, SeoMetadata>;

function buildAbsoluteUrl(path: string) {
	return new URL(path, siteUrl).toString();
}

export function buildSeoHead(metadata: SeoMetadata) {
	const canonicalUrl = buildAbsoluteUrl(metadata.path);
	const imageUrl = buildAbsoluteUrl(metadata.ogImage ?? defaultOgImage);

	return {
		meta: [
			{ title: metadata.title },
			{ name: "description", content: metadata.description },
			{ property: "og:site_name", content: siteName },
			{ property: "og:type", content: "website" },
			{ property: "og:title", content: metadata.title },
			{ property: "og:description", content: metadata.description },
			{ property: "og:url", content: canonicalUrl },
			{ property: "og:image", content: imageUrl },
			{ name: "twitter:card", content: "summary_large_image" },
			{ name: "twitter:title", content: metadata.title },
			{ name: "twitter:description", content: metadata.description },
			{ name: "twitter:image", content: imageUrl }
		],
		links: [{ rel: "canonical", href: canonicalUrl }]
	};
}

export function buildNoIndexHead(title: string) {
	return { meta: [{ title }, { name: "robots", content: "noindex, nofollow" }] };
}

interface FaqJsonLdItem {
	answer: string;
	question: string;
}

export function buildFaqPageJsonLd(items: readonly FaqJsonLdItem[]) {
	return {
		"@context": "https://schema.org",
		"@type": "FAQPage",
		mainEntity: items.map((item) => ({
			"@type": "Question",
			name: item.question,
			acceptedAnswer: { "@type": "Answer", text: item.answer }
		}))
	};
}

export function buildWebSiteJsonLd() {
	return {
		"@context": "https://schema.org",
		"@type": "WebSite",
		name: siteName,
		alternateName: "Vertigo Visuals",
		url: `${siteUrl}/`
	};
}

const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function buildOpeningHours() {
	const schedules = new Map<string, { days: string[]; opens: string; closes: string }>();

	for (const [index, day] of weekdays.entries()) {
		const hours = DEFAULT_BOOKING_AVAILABILITY_SETTINGS.weekSchedule[index];

		if (!hours) {
			continue;
		}

		const { startTime, endTime } = hours;
		const key = `${startTime}-${endTime}`;
		const schedule = schedules.get(key);

		if (schedule) {
			schedule.days.push(day);
		} else {
			schedules.set(key, { days: [day], opens: startTime, closes: endTime });
		}
	}

	return Array.from(schedules.values(), ({ days, opens, closes }) => ({
		"@type": "OpeningHoursSpecification",
		dayOfWeek: days.length === 1 ? days[0] : days,
		opens,
		closes
	}));
}

function buildOffer(name: string, price: number) {
	return { "@type": "Offer", name, price: String(price), priceCurrency: BOOKING_INVOICE_CURRENCY };
}

export function buildLocalBusinessJsonLd() {
	return {
		"@context": "https://schema.org",
		"@type": "LocalBusiness",
		name: siteName,
		description: seoMetadata.home.description,
		url: siteUrl,
		image: buildAbsoluteUrl(defaultOgImage),
		telephone: `+61${CONTACT_PHONE.slice(1)}`,
		email: CONTACT_EMAIL,
		priceRange: DURATION_OPTIONS.map(
			(duration) => `${formatBookingPrice(DURATION_PRICES[duration])}/${duration}`
		).join(", "),
		areaServed: "South West Sydney, NSW, Australia",
		address: { "@type": "PostalAddress", ...STUDIO_POSTAL_ADDRESS },
		openingHoursSpecification: buildOpeningHours(),
		sameAs: [siteUrl, INSTAGRAM_URL],
		offers: [
			...DURATION_OPTIONS.map((duration) =>
				buildOffer(
					`${duration.slice(0, -1)} hour podcast studio session`,
					DURATION_PRICES[duration]
				)
			),
			buildOffer("4K recording add-on", ADDON_PRICES["4K UHD Recording"]),
			buildOffer("Video editing add-on", ADDON_PRICES["Essential Edit"]),
			buildOffer("Edited social media clips add-on", ADDON_PRICES["Clip Volume Pack"]),
			buildOffer("Remote podcast add-on", ADDON_PRICES["Remote Podcast"])
		]
	};
}
