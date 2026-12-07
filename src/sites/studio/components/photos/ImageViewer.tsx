import { useId, useRef, useState, type RefObject } from "react";
import { Image } from "@unpic/react";
import { Maximize2, X } from "lucide-react";
import { Button } from "#/components/ui/button";
import { useMountEffect } from "#/lib/use-mount-effect";
import { cn } from "#/lib/utils";
import type { PhotoGalleryImage } from "#studio/content/photos";

const imageViewerOpenButtonClassName =
	"absolute right-6 bottom-6 rounded-full bg-background/80 opacity-100 shadow-md backdrop-blur transition-opacity md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100";

export interface ImageViewerOpenButtonProps {
	className?: string;
	image: PhotoGalleryImage;
	onSelect: (image: PhotoGalleryImage) => void;
}

export function ImageViewerOpenButton({ className, image, onSelect }: ImageViewerOpenButtonProps) {
	return (
		<Button
			type="button"
			variant="secondary"
			size="icon"
			className={cn(imageViewerOpenButtonClassName, className)}
			aria-label={`View larger image of ${image.caption ?? image.alt}`}
			onClick={() => {
				onSelect(image);
			}}>
			<Maximize2
				aria-hidden="true"
				className="size-5"
			/>
		</Button>
	);
}

export interface ImageViewerTriggerProps {
	className?: string;
	image: PhotoGalleryImage;
	imageClassName?: string;
	loading?: "eager" | "lazy";
	onSelect: (image: PhotoGalleryImage) => void;
}

export function ImageViewerTrigger({
	className,
	image,
	imageClassName,
	loading = "lazy",
	onSelect
}: ImageViewerTriggerProps) {
	return (
		<button
			type="button"
			aria-label={`View larger image of ${image.caption ?? image.alt}`}
			className={cn(
				"group relative block w-full cursor-zoom-in overflow-hidden rounded-lg text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset",
				className
			)}
			onClick={() => {
				onSelect(image);
			}}>
			<Image
				src={image.src}
				alt={image.alt}
				layout="constrained"
				width={image.width}
				height={image.height}
				loading={loading}
				className={imageClassName}
			/>
			<span
				aria-hidden="true"
				className={cn(
					imageViewerOpenButtonClassName,
					"pointer-events-none flex size-9 items-center justify-center text-foreground"
				)}>
				<Maximize2 className="size-5" />
			</span>
		</button>
	);
}

export interface ImageViewerProps {
	image: PhotoGalleryImage | null;
	onClose: () => void;
}

export function useImageViewer() {
	const [image, selectImage] = useState<PhotoGalleryImage | null>(null);

	return { selectImage, viewerProps: { image, onClose: () => selectImage(null) } };
}

function OpenImageViewerSync({
	closeButtonRef,
	dialogRef,
	previousFocusRef
}: {
	closeButtonRef: RefObject<HTMLButtonElement | null>;
	dialogRef: RefObject<HTMLDialogElement | null>;
	previousFocusRef: RefObject<HTMLElement | null>;
}) {
	useMountEffect(() => {
		const dialog = dialogRef.current;

		if (dialog && !dialog.open) {
			previousFocusRef.current =
				document.activeElement instanceof HTMLElement ? document.activeElement : null;
			dialog.showModal();
			requestAnimationFrame(() => {
				closeButtonRef.current?.focus();
			});
		}

		// Stop the page and Lenis from scrolling behind the image viewer.
		const previousOverflow = document.body.style.overflow;
		document.body.style.overflow = "hidden";

		return () => {
			document.body.style.overflow = previousOverflow;

			if (dialog?.open) {
				dialog.close();
			}
		};
	});

	return null;
}

export function ImageViewer({ image, onClose }: ImageViewerProps) {
	const titleId = useId();
	const dialogRef = useRef<HTMLDialogElement>(null);
	const closeButtonRef = useRef<HTMLButtonElement>(null);
	const previousFocusRef = useRef<HTMLElement | null>(null);

	return (
		<dialog
			ref={dialogRef}
			aria-labelledby={titleId}
			className="fixed inset-0 m-0 h-dvh max-h-none w-dvw max-w-none overflow-hidden bg-black/80 p-0 text-inherit backdrop:bg-black/80"
			data-lenis-prevent
			onClose={() => {
				onClose();
				requestAnimationFrame(() => {
					previousFocusRef.current?.focus();
				});
			}}
			onMouseDown={(event) => {
				const target = event.target;

				const clickedViewerBackground =
					target instanceof HTMLElement && target.dataset.imageViewerBackground !== undefined;

				if (event.target === event.currentTarget || clickedViewerBackground) {
					event.currentTarget.close();
				}
			}}
			onWheel={(event) => {
				event.stopPropagation();
			}}>
			{image ? (
				<OpenImageViewerSync
					closeButtonRef={closeButtonRef}
					dialogRef={dialogRef}
					previousFocusRef={previousFocusRef}
				/>
			) : null}
			<div
				className="relative flex h-dvh w-dvw items-center justify-center p-0"
				data-image-viewer-background>
				<h2
					id={titleId}
					className="sr-only">
					{image?.caption ?? "Image preview"}
				</h2>
				{image ? (
					<Image
						src={image.src}
						alt={image.alt}
						layout="constrained"
						width={image.width}
						height={image.height}
						className="block max-h-full max-w-full object-contain"
					/>
				) : null}
				<Button
					ref={closeButtonRef}
					type="button"
					variant="secondary"
					size="icon"
					className="fixed top-3 right-3 z-10 rounded-full shadow-md sm:top-4 sm:right-4"
					aria-label="Close image viewer"
					onClick={() => {
						dialogRef.current?.close();
					}}>
					<X
						aria-hidden="true"
						className="size-5"
					/>
				</Button>
			</div>
		</dialog>
	);
}
