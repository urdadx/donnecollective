import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogTitle,
} from "@donnecollective/ui/components/dialog";

import SocialLinks from "@/components/social-links";

interface ContactDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
}

export default function ContactDialog({ open, onOpenChange }: ContactDialogProps) {
	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="overflow-hidden border border-white/15 bg-[#0a0808]/95 p-7 text-white shadow-[0_30px_120px_rgba(0,0,0,0.75)] ring-0 backdrop-blur-2xl sm:max-w-md sm:p-9">
				<div>
					<p className="mb-5 text-[9px] tracking-[0.3em] text-[#ffc6aa]/70 uppercase">
						Stay connected
					</p>
					<DialogTitle className="font-display text-2xl leading-tight tracking-[0.03em] uppercase sm:text-xl">
						Find us online.
					</DialogTitle>
					<DialogDescription className="mt-3 text-sm leading-6 text-white/55 ">
						Follow the collection and send us a message through any of our
						social channels.
					</DialogDescription>
				</div>

				<div className="mt-2 ">
					<SocialLinks />
				</div>
			</DialogContent>
		</Dialog>
	);
}
