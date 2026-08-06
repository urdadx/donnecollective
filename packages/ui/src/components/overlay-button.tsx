import { cn } from "@donnecollective/ui/lib/utils";
import { motion, type HTMLMotionProps } from "motion/react";

type OverlayButtonProps = Omit<HTMLMotionProps<"button">, "children"> & {
	label: string;
};

export default function OverlayButton({
	label,
	className,
	type = "button",
	...props
}: OverlayButtonProps) {
	return (
		<motion.button
			type={type}
			whileTap={{ scale: 0.985 }}
			transition={{ duration: 0.12, ease: "easeOut" }}
			className={cn(
				"radial-gradient relative isolate overflow-hidden rounded-full border border-white/25 px-7 py-4 text-sm font-medium tracking-[0.16em] uppercase transition-colors duration-200 hover:border-white/40 disabled:cursor-default disabled:opacity-70",
				className,
			)}
			{...props}>
			<motion.span
				aria-hidden="true"
				initial={{ x: "-120%" }}
				animate={{ x: "120%" }}
				transition={{
					duration: 1.15,
					repeat: Infinity,
					repeatDelay: 1.6,
					ease: "easeInOut",
				}}
				className="linear-overlay pointer-events-none absolute inset-0 rounded-full"
			/>
			<span className="relative z-10 block h-full w-full text-neutral-100">
				{label}
			</span>
		</motion.button>
	);
}
