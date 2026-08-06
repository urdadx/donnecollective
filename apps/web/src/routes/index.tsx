import { DitherShader } from "@donnecollective/ui/components/ui/dither-shader";
import { createFileRoute } from "@tanstack/react-router";
import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";

import galaxyImage from "@/assets/galaxy_one.jpg";
import CollectionSection from "@/components/collection-section";
import ContactDialog from "@/components/contact-dialog";
import SocialLinks from "@/components/social-links";
import WaitlistSection from "@/components/waitlist-section";
import OverlayButton from "@donnecollective/ui/components/overlay-button";

export const Route = createFileRoute("/")({
	component: HomeComponent,
});

function HomeComponent() {
	const [isContactOpen, setIsContactOpen] = useState(false);
	const reduceMotion = useReducedMotion();

	const reveal = (delay: number) => ({
		initial: reduceMotion ? false : { opacity: 0, y: 24 },
		animate: { opacity: 1, y: 0 },
		transition: { duration: 0.8, delay, ease: [0.22, 1, 0.36, 1] as const },
	});

	function scrollToWaitlist() {
		document
			.getElementById("waitlist")
			?.scrollIntoView({ behavior: "smooth", block: "start" });
	}

	return (
		<div className="waitlist-page relative min-h-svh overflow-hidden bg-[#050403] text-[#f7f3ed] selection:bg-[#ffb285]/30">
			<ContactDialog open={isContactOpen} onOpenChange={setIsContactOpen} />
			<div className="galaxy-drift pointer-events-none fixed inset-0">
				<DitherShader
					src={galaxyImage}
					gridSize={3}
					ditherMode="bayer"
					colorMode="original"
					brightness={-0.14}
					contrast={1.18}
					threshold={0.38}
					className="h-full w-full opacity-70"
				/>
			</div>
			<div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_67%_43%,transparent_0%,rgba(5,4,3,0.18)_30%,rgba(5,4,3,0.9)_78%),linear-gradient(180deg,rgba(5,4,3,0.35),rgba(5,4,3,0.76))]" />
			<div className="space-grid pointer-events-none fixed inset-0 opacity-25" />
			<div className="grain pointer-events-none fixed inset-0 z-30 opacity-30" />

			<header className="relative z-20 mx-auto flex w-full max-w-[1600px] items-center justify-between px-5 py-5 sm:px-8 lg:px-12 lg:py-7">
				<a
					href="#top"
					className="font-display text-sm tracking-[0.12em] text-white sm:text-lg">
					DONNÉ
				</a>

				<button
					type="button"
					onClick={() => setIsContactOpen(true)}
					className="rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs tracking-[0.18em] text-white/80 uppercase backdrop-blur-md transition hover:border-white/35 hover:bg-white/10">
					Contact us
				</button>
			</header>

			<main
				id="top"
				className="relative z-10 mx-auto w-full max-w-[1600px] px-5 sm:px-8 lg:px-12">
				<section className="relative z-10 mx-auto flex max-w-6xl items-center py-24 text-center sm:py-30">
					<div className="w-full">
						<h1 className="font-display mx-auto max-w-7xl text-[clamp(1.9rem,3vw,3.25rem)] leading-none tracking-[0.04em] uppercase">
							{/* <motion.span
								{...reveal(0.12)}
								className="block"></motion.span> */}
							<motion.span
								{...reveal(0.2)}
								className="mt-[0.16em] block bg-[linear-gradient(105deg,#fff_15%,#f0b08f_55%,#a89dff)] bg-clip-text text-transparent">
								After Dark
							</motion.span>
						</h1>
						<motion.div
							{...reveal(0.3)}
							className="mx-auto mt-8 max-w-xl sm:mt-10">
							<p className="mx-auto max-w-lg text-sm leading-6 text-white/62 sm:text-base sm:leading-7">
								Inspired by the energy of the night, after dark
								reflects confidence, self discovery and the endless
								potential
							</p>
						</motion.div>
						<OverlayButton
							type="submit"
							label="Get Early Access"
							onClick={scrollToWaitlist}
							className="mt-8 h-12 max-w-3xl py-3  bg-[#fff7f1]/10"
						/>{" "}
					</div>
				</section>

				<CollectionSection />
				<WaitlistSection />
			</main>

			<footer className="relative z-20 mx-auto flex w-full max-w-[1600px] items-center justify-between border-t border-white/10 px-5 py-4 text-[9px] tracking-[0.2em] text-white/35 uppercase sm:px-8 lg:px-12">
				<p>Donne Collective / 2026</p>
				<div className="hidden items-center gap-7 sm:flex">
					<span>AFTER DARK</span>
				</div>
				<SocialLinks variant="icons" />
			</footer>
		</div>
	);
}
