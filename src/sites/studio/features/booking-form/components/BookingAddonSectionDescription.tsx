import { Link } from "@tanstack/react-router";
import { studioSite } from "#/config/sites";
import type { ADDON_SECTIONS } from "#studio/features/booking-form/lib/booking-form-model";

type BookingAddonSectionTitle = (typeof ADDON_SECTIONS)[number]["title"];

const sectionDescriptions = {
	"Production Add-ons": "Enhance your recording session.",
	"Editing Services": "Select the long-form editing services you want for your content.",
	"Clip Services": "Select the short-form clip services you want for your social media content."
} as const satisfies Record<BookingAddonSectionTitle, string>;

interface BookingAddonSectionDescriptionProps {
	sectionTitle: BookingAddonSectionTitle;
}

export function BookingAddonSectionDescription({
	sectionTitle
}: BookingAddonSectionDescriptionProps) {
	const description = sectionDescriptions[sectionTitle];

	if (sectionTitle === "Production Add-ons") {
		return description;
	}

	return (
		<>
			{description}{" "}
			<Link
				to={studioSite.routes.pricing}
				hash="editing-services"
				className="studio-accent-link"
				rel="noreferrer"
				target="_blank">
				Learn more
			</Link>
			.
		</>
	);
}
