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
			initial={{ "--x": "-110%", scale: 1 }}
			animate={{ "--x": "110%" }}
			whileHover={{ scale: 1.02, y: -1 }}
			whileTap={{ scale: 0.97 }}
			transition={{
				repeat: Infinity,
				repeatType: "loop",
				repeatDelay: 1.4,
				duration: 1.2,
				ease: "easeInOut",
				scale: {
					type: "spring",
					stiffness: 300,
					damping: 22,
				},
			}}
			className={cn(
        "radial-gradient relative isolate overflow-hidden rounded-full border border-white/25 px-7 py-4 text-sm font-medium tracking-[0.16em] uppercase disabled:cursor-default disabled:opacity-70",
				className,
			)}
			{...props}>
			<span
				aria-hidden="true"
				className="linear-overlay pointer-events-none absolute inset-0 rounded-full"
			/>
			<span className="linear-mask relative block h-full w-full text-neutral-100">
				{label}
			</span>
		</motion.button>
	);
}
