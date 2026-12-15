import { z } from "zod";
import { searchOptionalField } from "#studio/lib/search-schema";

export interface BookingCompleteSearch {
	session_id?: string;
}

const nonEmptySearchStringSchema = z.string().min(1);

export const bookingCompleteSearchSchema = z.object({
	session_id: searchOptionalField(nonEmptySearchStringSchema)
});
