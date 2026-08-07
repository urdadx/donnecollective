import { useState } from "react";
import { cn } from "@donnecollective/ui/lib/utils";
import {
	Carousel,
	CarouselContent,
	CarouselItem,
	CarouselNavigation,
} from "@donnecollective/ui/components/carousel";
import { Dialog, DialogContent, DialogTitle } from "@donnecollective/ui/components/dialog";
import blackBack from "@/assets/clothes/black_back.avif";
import blackFront from "@/assets/clothes/black_front.avif";
import brownBack from "@/assets/clothes/brown_back.avif";
import brownFront from "@/assets/clothes/brown_front.avif";

const collection = [
	{ src: blackFront, name: "Glow in the dark", view: "Front" },
	{ src: blackBack, name: "Glow in the dark", view: "Back" },
	{ src: brownFront, name: "Normal Light", view: "Front" },
	{ src: brownBack, name: "Normal Light", view: "Back" },
];

interface CollectionCardProps {
	item: (typeof collection)[number];
	eager?: boolean;
	marquee?: boolean;
	onClick?: () => void;
}

function CollectionCard({ item, eager = false, marquee = false, onClick }: CollectionCardProps) {
	return (
		<button
			type="button"
			onClick={onClick}
			aria-label={`View ${item.name} shirt, ${item.view.toLowerCase()} view`}
			className={cn(
				"group cursor-pointer text-left",
				marquee ? "w-[clamp(320px,48vw,460px)] shrink-0" : "w-full min-w-0",
			)}>
			<div className="relative aspect-3/2 overflow-hidden border border-white/10 bg-black/60">
				<img
					src={item.src}
					alt={`${item.name} shirt, ${item.view.toLowerCase()} view`}
					loading={eager ? "eager" : "lazy"}
					className="h-full w-full object-cover transition duration-700 ease-out group-hover:scale-[1.035]"
				/>
				<div className="pointer-events-none absolute inset-0 bg-[linear-gradient(145deg,rgba(255,255,255,0.06),transparent_35%,rgba(107,86,255,0.06))]" />
			</div>
			<div className="mt-2 flex flex-col gap-1 px-1 text-[7px] tracking-[0.12em] uppercase sm:mt-3 sm:flex-row sm:items-center sm:justify-between sm:text-[9px] sm:tracking-[0.18em]">
				<p className="truncate text-white/70 text-xs">{item.name}</p>
				<p className="text-white/50">{item.view}</p>
			</div>
		</button>
	);
}

interface MarqueeCollectionProps {
	className: string;
	onSelect: (index: number) => void;
}

function MarqueeCollection({ className, onSelect }: MarqueeCollectionProps) {
	return (
		<div className={cn("collection-marquee overflow-hidden", className)}>
			<div className="collection-marquee-track flex w-max">
				<div className="flex gap-3 pr-3">
					{collection.map((item, index) => (
						<CollectionCard
							key={item.src}
							item={item}
							eager={index < 2}
							marquee
							onClick={() => onSelect(index)}
						/>
					))}
				</div>
				<div className="flex gap-3 pr-3" aria-hidden="true">
					{collection.map((item) => (
						<CollectionCard
							key={`duplicate-${item.src}`}
							item={item}
							marquee
							onClick={() => onSelect(collection.indexOf(item))}
						/>
					))}
				</div>
			</div>
		</div>
	);
}

export default function CollectionSection() {
	const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

	return (
		<section aria-labelledby="collection-title" className="pb-6">
			<div className="mx-auto mb-8 flex max-w-6xl flex-col justify-center gap-4 sm:items-center sm:gap-8">
				<h2
					id="collection-title"
					className="font-display text-center text-base tracking-[-0.02em] uppercase sm:text-xl">
					Collection
				</h2>
			</div>

			<MarqueeCollection className="lg:hidden" onSelect={setLightboxIndex} />

			<MarqueeCollection className="hidden lg:block" onSelect={setLightboxIndex} />
			<p className="mx-auto mt-4 text-white/55 flex max-w-6xl flex-col text-center gap-2 sm:items-center ">
				<span className="mx-auto flex gap-1 text-[#ffc3a3]">★ ★ ★★ ★ </span>
				Premium 300 GSM cotton with vintage wash, custom construction, and hidden
				nebula that glows
			</p>

			<Dialog open={lightboxIndex !== null} onOpenChange={() => setLightboxIndex(null)}>
				<DialogContent
					className="max-w-[calc(100%-1.5rem)]  rounded-none bg-transparent p-0 text-white ring-0 sm:max-w-2xl"
					showCloseButton={false}>
					<DialogTitle className="sr-only">
						{collection[lightboxIndex ?? 0].name} -{" "}
						{collection[lightboxIndex ?? 0].view} view
					</DialogTitle>
					<Carousel
						index={lightboxIndex ?? 0}
						onIndexChange={(i) => setLightboxIndex(i)}
						disableDrag={false}
						className="overflow-hidden rounded-none h-full">
						<CarouselContent>
							{collection.map((item) => (
								<CarouselItem key={item.src}>
									<div className="relative aspect-3/2 w-full overflow-hidden bg-black sm:aspect-4/3">
										<img
											src={item.src}
											alt={`${item.name} shirt, ${item.view.toLowerCase()} view`}
											className="h-full w-full object-contain p-2"
										/>
										<div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-wrap items-center justify-between gap-1 bg-linear-to-t from-black/80 to-transparent p-4 text-[9px] tracking-[0.16em] uppercase sm:text-[11px]">
											<p className="text-white/90">
												{item.name}
											</p>
											<p className="text-white/50">
												{item.view}
											</p>
										</div>
									</div>
								</CarouselItem>
							))}
						</CarouselContent>
						<CarouselNavigation
							className="left-2 right-2 top-1/2 w-auto -translate-y-1/2 justify-between"
							classNameButton="bg-white/15 *:stroke-white backdrop-blur-md"
							alwaysShow
						/>
					</Carousel>
				</DialogContent>
			</Dialog>
		</section>
	);
}
