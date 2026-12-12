import type { pdf } from "@react-pdf/renderer";
import { z } from "zod";

const pdfStreamChunkSchema = z.union([
	z.instanceof(Uint8Array),
	z.string(),
	z.instanceof(ArrayBuffer)
]);

const asyncIterableSchema = z.custom<AsyncIterable<unknown>>((value) => {
	if (value === null || Array.isArray(value) || !(value instanceof Object)) {
		return false;
	}

	if (!(Symbol.asyncIterator in value)) {
		return false;
	}

	const iteratorCandidate = value[Symbol.asyncIterator];

	return z.function().safeParse(iteratorCandidate).success;
});

type PdfStream = Awaited<ReturnType<ReturnType<typeof pdf>["toBuffer"]>>;

export async function readPdfStream(stream: PdfStream) {
	const parsedStream = asyncIterableSchema.safeParse(stream);

	if (!parsedStream.success) {
		throw new TypeError("PDF renderer returned an unsupported stream.");
	}

	const chunks: Uint8Array[] = [];
	let totalLength = 0;

	for await (const chunk of parsedStream.data) {
		const parsedChunk = pdfStreamChunkSchema.safeParse(chunk);

		if (!parsedChunk.success) {
			throw new TypeError("PDF stream emitted an unsupported chunk type.");
		}

		let bytes: Uint8Array;

		if (parsedChunk.data instanceof Uint8Array) {
			bytes = parsedChunk.data;
		} else if (parsedChunk.data instanceof ArrayBuffer) {
			bytes = new Uint8Array(parsedChunk.data);
		} else {
			bytes = new TextEncoder().encode(parsedChunk.data);
		}

		chunks.push(bytes);
		totalLength += bytes.byteLength;
	}

	const output = new Uint8Array(totalLength);
	let offset = 0;

	for (const chunk of chunks) {
		output.set(chunk, offset);
		offset += chunk.byteLength;
	}

	return output;
}
