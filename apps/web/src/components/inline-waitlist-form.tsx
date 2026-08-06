import OverlayButton from "@donnecollective/ui/components/overlay-button";

export default function InlineWaitlistForm() {
	function scrollToWaitlist() {
		document
			.getElementById("waitlist")
			?.scrollIntoView({ behavior: "smooth", block: "start" });
	}

	return (
		<OverlayButton
			type="submit"
			label="Get Early Access"
			onClick={scrollToWaitlist}
			className="mt-7 h-14 max-w-3xl bg-[#fff7f1]/10"
		/>
	);
}
