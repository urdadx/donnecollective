import blackBack from "@/assets/clothes/black_back.avif";
import blackFront from "@/assets/clothes/black_front.avif";
import brownBack from "@/assets/clothes/brown_back.avif";
import brownFront from "@/assets/clothes/brown_front.avif";

const collection = [
	{ src: blackFront, name: "Midnight", view: "Front" },
	{ src: blackBack, name: "Midnight", view: "Back" },
	{ src: brownFront, name: "Eclipse", view: "Front" },
	{ src: brownBack, name: "Eclipse", view: "Back" },
];

interface CollectionCardProps {
	item: (typeof collection)[number];
	eager?: boolean;
	marquee?: boolean;
}

function CollectionCard({ item, eager = false, marquee = false }: CollectionCardProps) {
	return (
		<article
			className={
				marquee ? "group w-[clamp(300px,29vw,460px)] shrink-0" : "group min-w-0"
			}>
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
				<p className="truncate text-white/70">{item.name}</p>
				<p className="text-white/30">{item.view}</p>
			</div>
		</article>
	);
}

export default function CollectionSection() {
	return (
		<section aria-labelledby="collection-title" className="pb-6">
			<div className="mx-auto mb-8 flex max-w-6xl flex-col justify-center gap-4 sm:items-center sm:gap-8">
				<h2
					id="collection-title"
					className="font-display text-center text-base tracking-[-0.02em] uppercase sm:text-xl">
					Collection
				</h2>
			</div>

			<div className="grid grid-cols-2 gap-2 sm:gap-3 lg:hidden">
				{collection.map((item, index) => (
					<CollectionCard key={item.src} item={item} eager={index < 2} />
				))}
			</div>

			<div className="collection-marquee hidden overflow-hidden lg:block">
				<div className="collection-marquee-track flex w-max">
					<div className="flex gap-3 pr-3">
						{collection.map((item, index) => (
							<CollectionCard
								key={item.src}
								item={item}
								eager={index < 2}
								marquee
							/>
						))}
					</div>
					<div className="flex gap-3 pr-3" aria-hidden="true">
						{collection.map((item) => (
							<CollectionCard
								key={`duplicate-${item.src}`}
								item={item}
								marquee
							/>
						))}
					</div>
				</div>
			</div>
			<p className="mx-auto mt-4 text-white/55 flex max-w-6xl flex-col text-center gap-2 sm:items-center ">
				<span className="mx-auto flex gap-1 text-[#ffc3a3]">★ ★ ★★ ★ </span>
				Premium 300 GSM cotton with vintage wash, custom construction, and hidden
				nebula that glows
			</p>
		</section>
	);
}
