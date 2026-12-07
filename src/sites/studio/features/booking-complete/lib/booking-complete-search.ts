import { type PackageSize, PACKAGE_SIZES } from "#/domain/booking/price-constants";
import { z } from "zod";
import { searchOptionalField } from "#studio/lib/search-schema";

export type BookingCompleteSearch = {
	package_id?: string;
	package_size?: PackageSize;
	session_id?: string;
};

const nonEmptySearchStringSchema = z.string().min(1);

const packageSizeSchema = z.literal(PACKAGE_SIZES);

export const bookingCompleteSearchSchema = z.object({
	package_id: searchOptionalField(nonEmptySearchStringSchema),
	package_size: searchOptionalField(
		z.union([packageSizeSchema, z.coerce.number().pipe(packageSizeSchema)])
	),
	session_id: searchOptionalField(nonEmptySearchStringSchema)
});
