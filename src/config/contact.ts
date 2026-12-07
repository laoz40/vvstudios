export const CONTACT_EMAIL = "contact@vertigovisuals.com.au";

export const CONTACT_PHONE = "0434367184";

export const STUDIO_POSTAL_ADDRESS = {
	streetAddress: "23 Fields Rd",
	addressLocality: "Macquarie Fields",
	addressRegion: "NSW",
	postalCode: "2564",
	addressCountry: "AU"
} as const;

export const STUDIO_ADDRESS = `${STUDIO_POSTAL_ADDRESS.streetAddress}, ${STUDIO_POSTAL_ADDRESS.addressLocality} ${STUDIO_POSTAL_ADDRESS.addressRegion} ${STUDIO_POSTAL_ADDRESS.postalCode}`;

export const STUDIO_ADDRESS_URL = "https://maps.app.goo.gl/pVx8fg9S4LhtKVjG7";

export const INSTAGRAM_URL = "https://www.instagram.com/vertigovisuals.au/";
