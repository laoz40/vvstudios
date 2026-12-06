import { useRef } from "react";
import MailFilledIcon from "#/components/ui/mail-filled-icon";
import PhoneVolume from "#/components/ui/phone-volume";
import type { AnimatedIconHandle } from "#/components/ui/types";
import { DropdownMenuGroup } from "#/components/ui/dropdown-menu";

export function AdminQuickContact({ email, phone }: { email: string; phone?: string }) {
	const emailIconRef = useRef<AnimatedIconHandle | null>(null);
	const phoneIconRef = useRef<AnimatedIconHandle | null>(null);

	return (
		<DropdownMenuGroup>
			<div className="flex items-center gap-2 px-2 py-1">
				<a
					href={`mailto:${email}`}
					aria-label="Email customer"
					title="Email customer"
					className="flex size-8 items-center justify-center rounded-sm text-muted-foreground hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
					onPointerEnter={() => emailIconRef.current?.startAnimation()}
					onPointerLeave={() => emailIconRef.current?.stopAnimation()}
					onFocus={() => emailIconRef.current?.startAnimation()}
					onBlur={() => emailIconRef.current?.stopAnimation()}>
					<MailFilledIcon
						ref={emailIconRef}
						size={20}
						aria-hidden
					/>
				</a>
				{phone ? (
					<a
						href={`tel:${phone}`}
						aria-label="Call customer"
						title="Call customer"
						className="flex size-8 items-center justify-center rounded-sm text-muted-foreground hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
						onPointerEnter={() => phoneIconRef.current?.startAnimation()}
						onPointerLeave={() => phoneIconRef.current?.stopAnimation()}
						onFocus={() => phoneIconRef.current?.startAnimation()}
						onBlur={() => phoneIconRef.current?.stopAnimation()}>
						<PhoneVolume
							ref={phoneIconRef}
							size={20}
							aria-hidden
						/>
					</a>
				) : null}
			</div>
		</DropdownMenuGroup>
	);
}
