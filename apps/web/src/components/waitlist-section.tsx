import OverlayButton from "@donnecollective/ui/components/overlay-button";
import { useMutation } from "@tanstack/react-query";
import { CircleCheck } from "lucide-react";
import { useState, type FormEvent } from "react";

import WaitlistConfirmationDialog from "@/components/waitlist-confirmation-dialog";
import { trpc } from "@/utils/trpc";

const benefits = [
	"Early access before the public launch",
	"Behind-the-scenes updates",
	"Exclusive launch announcements",
];

const fieldClassName =
	"mt-2 h-12 w-full border border-white/12 bg-black/25 px-4 text-sm text-white outline-none backdrop-blur-xl transition placeholder:text-white/25 focus:border-[#ffc3a3]/50 focus:bg-black/40 focus:shadow-[0_0_0_4px_rgba(255,183,141,0.06)]";

export default function WaitlistSection() {
	const [isConfirmationOpen, setIsConfirmationOpen] = useState(false);
	const [error, setError] = useState("");
	const joinWaitlistMutation = useMutation(trpc.waitlist.join.mutationOptions());

	async function joinWaitlist(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setError("");

		const form = event.currentTarget;
		const formData = new FormData(form);
		const preferredSize = formData.get("preferredSize");

		try {
			await joinWaitlistMutation.mutateAsync({
				firstName: String(formData.get("firstName")),
				email: String(formData.get("email")),
				preferredSize: preferredSize
					? (String(preferredSize) as "xs" | "s" | "m" | "l" | "xl" | "xxl")
					: undefined,
			});
			form.reset();
			setIsConfirmationOpen(true);
		} catch {
			setError("We couldn't add you to the list. Please try again.");
		}
	}

	return (
		<>
			<WaitlistConfirmationDialog
				open={isConfirmationOpen}
				onOpenChange={setIsConfirmationOpen}
			/>

			<section
				id="waitlist"
				aria-labelledby="waitlist-title"
				className="py-14 sm:py-20">
				<div className="grid overflow-hidden  border border-white/10 bg-black/25 backdrop-blur-xl lg:grid-cols-2">
					<div className="relative p-7 sm:p-10 lg:p-14">
						<div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_0%_0%,rgba(255,176,138,0.1),transparent_45%)]" />
						<div className="relative">
							<h2
								id="waitlist-title"
								className="font-display max-w-lg text-base leading-tight tracking-[0.02em] uppercase sm:text-2xl">
								Join the Waitlist
							</h2>
							<p className="mt-4 max-w-md text-sm leading-6 text-white/55 sm:text-base sm:leading-7">
								Be the first to know when the collection launches.
							</p>

							<div className="mt-4 pt-7">
								<p className="mb-5 text-xs tracking-[0.18em] text-white/40 uppercase">
									You'll get:
								</p>
								<ul className="space-y-4">
									{benefits.map((benefit) => (
										<li
											key={benefit}
											className="flex items-center gap-3 text-sm text-white/75">
											<CircleCheck
												className="size-5 shrink-0 text-[#ffc3a3]"
												strokeWidth={1.6}
											/>
											<span>{benefit}</span>
										</li>
									))}
								</ul>
							</div>
						</div>
					</div>

					<form
						onSubmit={joinWaitlist}
						className="border-t border-white/10 bg-white/2.5 p-7 sm:p-10 lg:border-t-0 lg:border-l lg:p-14">
						<div className="space-y-5">
							<label className="block text-[10px] tracking-[0.16em] text-white uppercase">
								First Name
								<input
									required
									type="text"
									name="firstName"
									autoComplete="given-name"
									placeholder="Your first name"
									className={fieldClassName}
								/>
							</label>

							<label className="block text-[10px] tracking-[0.16em] text-white uppercase">
								Email Address
								<input
									required
									type="email"
									name="email"
									autoComplete="email"
									placeholder="you@example.com"
									className={fieldClassName}
								/>
							</label>

							<label className="block text-[10px] tracking-[0.16em] text-white uppercase">
								Preferred Size{" "}
								<span className="text-white/25">(Optional)</span>
								<select
									name="preferredSize"
									defaultValue=""
									className="mt-2 h-12 w-full border border-white/12  px-3 text-sm  outline-none transition focus:border-[#ffc3a3]/50 focus:shadow-[0_0_0_4px_rgba(255,183,141,0.06)]">
									<option value="" disabled>
										Select a size
									</option>
									<option value="xs" className="text-black/80">
										XS
									</option>
									<option value="s" className="text-black/80">
										S
									</option>
									<option value="m" className="text-black/80">
										M
									</option>
									<option value="l" className="text-black/80">
										L
									</option>
									<option value="xl" className="text-black/80">
										XL
									</option>
									<option value="xxl" className="text-black/80">
										XXL
									</option>
								</select>
							</label>
						</div>

						<OverlayButton
							type="submit"
							disabled={joinWaitlistMutation.isPending}
							label={
								joinWaitlistMutation.isPending
									? "Joining..."
									: "Get Early Access"
							}
							className="mt-7 h-14 w-full bg-[#fff7f1]/10"
						/>
						{error && (
							<p
								role="alert"
								className="mt-3 text-center text-xs text-red-300">
								{error}
							</p>
						)}
						<p className="mt-3 text-center text-[9px] tracking-[0.16em] text-white/30 uppercase">
							No spam. Only collection updates.
						</p>
					</form>
				</div>
			</section>
		</>
	);
}
