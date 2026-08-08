import {
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import {
	ChevronDown,
	Download,
	LockKeyhole,
	LogOut,
	Pencil,
	RefreshCw,
	Trash2,
	UserCircle,
	X,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { trpc } from "@/utils/trpc";

export const Route = createFileRoute("/waitlist")({
	component: WaitlistDashboard,
	head: () => ({
		meta: [{ title: "Waitlist Dashboard | Donne Collective" }],
	}),
});

function formatDate(value: string) {
	return new Intl.DateTimeFormat("en", {
		dateStyle: "medium",
		timeStyle: "short",
	}).format(new Date(`${value.replace(" ", "T")}Z`));
}

const SIZES = ["xs", "s", "m", "l", "xl", "xxl"] as const;

type WaitlistEntry = {
	id: number;
	firstName: string;
	email: string;
	preferredSize: (typeof SIZES)[number] | null;
	createdAt: string;
};

function toCsvRow(values: Array<string | number | null>): string {
	return values
		.map((value) => {
			const str = value === null ? "" : String(value);
			return `"${str.replace(/"/g, '""')}"`;
		})
		.join(",");
}

function downloadBlob(blob: Blob, filename: string) {
	const url = URL.createObjectURL(blob);
	const anchor = document.createElement("a");
	anchor.href = url;
	anchor.download = filename;
	anchor.click();
	URL.revokeObjectURL(url);
}

function exportCsv(entries: WaitlistEntry[]) {
	const header = ["Name", "Email", "Size", "Joined"];
	const rows = entries.map((entry) => [
		entry.firstName,
		entry.email,
		entry.preferredSize ?? "",
		formatDate(entry.createdAt),
	]);
	const csv = [header, ...rows].map(toCsvRow).join("\n");
	downloadBlob(
		new Blob([csv], { type: "text/csv;charset=utf-8;" }),
		`waitlist-${new Date().toISOString().slice(0, 10)}.csv`,
	);
}

function exportPdf(entries: WaitlistEntry[]) {
	const doc = new jsPDF({ orientation: "landscape" });
	doc.setFontSize(16);
	doc.text("Waitlist Dashboard", 14, 16);
	doc.setFontSize(9);
	doc.text(`Donne Collective — ${entries.length} signups`, 14, 22);
	autoTable(doc, {
		startY: 28,
		head: [["Name", "Email", "Size", "Joined"]],
		body: entries.map((entry) => [
			entry.firstName,
			entry.email,
			entry.preferredSize ?? "",
			formatDate(entry.createdAt),
		]),
		styles: { fontSize: 9 },
		headStyles: { fillColor: [40, 30, 25] },
	});
	doc.save(`waitlist-${new Date().toISOString().slice(0, 10)}.pdf`);
}

function WaitlistDashboard() {
	const [password, setPassword] = useState("");
	const [isUnlocked, setIsUnlocked] = useState(false);
	const [isChecking, setIsChecking] = useState(false);
	const [unlockFailed, setUnlockFailed] = useState(false);
	const queryClient = useQueryClient();
	const waitlistQuery = useQuery(
		trpc.waitlist.list.queryOptions(
			{ password },
			{
				enabled: isUnlocked,
				retry: false,
			},
		),
	);
	const updateMutation = useMutation(
		trpc.waitlist.update.mutationOptions({
			onSuccess: () => {
				toast.success("Entry updated");
				setEditingId(null);
				queryClient.invalidateQueries({
					queryKey: trpc.waitlist.list.queryKey({ password }),
				});
			},
		}),
	);
	const deleteMutation = useMutation(
		trpc.waitlist.delete.mutationOptions({
			onSuccess: (result) => {
				if (result.deleted) {
					toast.success("Entry deleted");
					queryClient.invalidateQueries({
						queryKey: trpc.waitlist.list.queryKey({ password }),
					});
				}
			},
		}),
	);
	const [editingId, setEditingId] = useState<number | null>(null);
	const [editFirstName, setEditFirstName] = useState("");
	const [editEmail, setEditEmail] = useState("");
	const [editSize, setEditSize] = useState<(typeof SIZES)[number] | "">("");
	const [isExportOpen, setIsExportOpen] = useState(false);
	const exportMenuRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		if (!isExportOpen) return;
		function onPointerDown(event: PointerEvent) {
			if (
				exportMenuRef.current &&
				!exportMenuRef.current.contains(event.target as Node)
			) {
				setIsExportOpen(false);
			}
		}
		document.addEventListener("pointerdown", onPointerDown);
		return () => document.removeEventListener("pointerdown", onPointerDown);
	}, [isExportOpen]);

	function handleExport(format: "csv" | "pdf") {
		const entries = (waitlistQuery.data ?? []) as WaitlistEntry[];
		if (entries.length === 0) {
			toast.error("No entries to export");
			return;
		}
		if (format === "csv") exportCsv(entries);
		else exportPdf(entries);
		setIsExportOpen(false);
		toast.success(`${format.toUpperCase()} exported`);
	}

	async function unlock(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setUnlockFailed(false);
		setIsChecking(true);

		try {
			await queryClient.fetchQuery(
				trpc.waitlist.list.queryOptions(
					{ password },
					{ retry: false },
				),
			);
			setIsUnlocked(true);
		} catch {
			setUnlockFailed(true);
			setPassword("");
			setIsUnlocked(false);
		} finally {
			setIsChecking(false);
		}
	}

	function lock() {
		setPassword("");
		setUnlockFailed(false);
		setIsUnlocked(false);
		queryClient.removeQueries({
			queryKey: trpc.waitlist.list.queryKey({ password }),
		});
		setEditingId(null);
	}

	function startEdit(entry: NonNullable<typeof waitlistQuery.data>[number]) {
		setEditingId(entry.id);
		setEditFirstName(entry.firstName);
		setEditEmail(entry.email);
		setEditSize(entry.preferredSize ?? "");
	}

	function cancelEdit() {
		setEditingId(null);
	}

	async function saveEdit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (editingId === null) return;

		await updateMutation.mutateAsync({
			password,
			id: editingId,
			firstName: editFirstName,
			email: editEmail,
			preferredSize: editSize === "" ? null : editSize,
		});
	}

	async function handleDelete(id: number) {
		if (!window.confirm("Delete this waitlist entry?")) return;

		await deleteMutation.mutateAsync({ password, id });
	}

	if (!isUnlocked) {
		return (
			<main className="flex min-h-svh items-center justify-center bg-[#050403] px-5 text-white">
				<div className="w-full max-w-md border border-white/10 bg-white/4 p-7 shadow-2xl sm:p-10">
					<div className="mb-7 flex size-11 items-center justify-center rounded-full border border-[#ffc3a3]/30 bg-[#ffc3a3]/8">
						<LockKeyhole
							className="size-5 text-[#ffc3a3]"
							strokeWidth={1.6}
						/>
					</div>
					<p className="text-[9px] tracking-[0.3em] text-[#ffc6aa]/65 uppercase">
						Private access
					</p>
					<h1 className="font-display mt-3 text-2xl tracking-[0.03em] uppercase">
						Waitlist
					</h1>
					<p className="mt-3 text-sm leading-6 text-white/50">
						Enter the dashboard password to view submissions.
					</p>

					<form onSubmit={unlock} className="mt-8">
						<label className="block text-[10px] tracking-[0.16em] uppercase">
							Password
							<input
								required
								autoFocus
								type="password"
								value={password}
								onChange={(event) =>
									setPassword(event.target.value)
								}
								autoComplete="current-password"
								className="mt-2 h-12 w-full border border-white/12 bg-black/30 px-4 text-sm outline-none transition focus:border-[#ffc3a3]/50"
							/>
						</label>
						{unlockFailed && (
							<p role="alert" className="mt-3 text-xs text-red-300">
								Incorrect password.
							</p>
						)}
						<button
							type="submit"
							disabled={isChecking}
							className="mt-6 h-12 w-full rounded-full border border-white/20 bg-white/10 text-xs tracking-[0.16em] uppercase transition hover:bg-white/15 disabled:opacity-60">
							{isChecking
								? "Checking..."
								: "Open dashboard"}
						</button>
					</form>
				</div>
			</main>
		);
	}

	const entries = waitlistQuery.data ?? [];

	return (
		<main className="min-h-svh bg-[#050403] px-5 py-8 text-white sm:px-8 lg:px-12">
			<div className="mx-auto max-w-7xl">
				<header className="flex flex-col gap-6 border-b border-white/10 pb-7 sm:flex-row sm:items-end sm:justify-between">
					<div>
						<Link
							to="/"
							className="text-[9px] tracking-[0.28em] text-[#ffc6aa]/65 uppercase">
							Donne Collective
						</Link>
						<h1 className="font-display mt-3 text-2xl tracking-[0.03em] uppercase sm:text-3xl">
							Waitlist Dashboard
						</h1>
					</div>
					<div className="flex gap-3">
						<button
							type="button"
							disabled={waitlistQuery.isFetching}
							onClick={() =>
								queryClient.invalidateQueries({
										queryKey: trpc.waitlist.list.queryKey(
											{ password },
										),
									})
							}
							className="flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-[10px] tracking-[0.14em] uppercase transition hover:bg-white/8 disabled:opacity-60">
							<RefreshCw
								className={`size-3.5 ${waitlistQuery.isFetching ? "animate-spin" : ""}`}
							/>
							Refresh
						</button>
						<button
							type="button"
							onClick={lock}
							className="flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-[10px] tracking-[0.14em] uppercase transition hover:bg-white/8">
							<LogOut className="size-3.5" />
							Lock
						</button>
						<div className="relative" ref={exportMenuRef}>
							<button
								type="button"
								disabled={entries.length === 0}
								onClick={() => setIsExportOpen((open) => !open)}
								className="flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-[10px] tracking-[0.14em] uppercase transition hover:bg-white/8 disabled:opacity-60">
								<Download className="size-3.5" />
								Export
								<ChevronDown className="size-3.5" />
							</button>
							{isExportOpen && (
								<div className="absolute right-0 z-30 mt-2 w-40 overflow-hidden border border-white/12 bg-[#0c0a08] shadow-2xl">
									<button
										type="button"
										onClick={() => handleExport("csv")}
										className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-[10px] tracking-[0.14em] uppercase transition hover:bg-white/8">
										CSV
									</button>
									<button
										type="button"
										onClick={() => handleExport("pdf")}
										className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-[10px] tracking-[0.14em] uppercase transition hover:bg-white/8">
										PDF
									</button>
								</div>
							)}
						</div>
					</div>
				</header>

				<section className="mt-8">
					<div className="mb-5 flex items-center gap-3">
						<UserCircle
							className="size-5 text-[#ffc3a3]"
							strokeWidth={1.6}
						/>
						<p className="text-sm text-white/60">
							<span className="font-medium text-white">
								{entries.length}
							</span>{" "}
							total signups
						</p>
					</div>

					<div className="overflow-x-auto border border-white/10">
						<table className="w-full min-w-205 border-collapse text-left text-sm">
							<thead className="bg-white/5 text-[9px] tracking-[0.18em] text-white/45 uppercase">
								<tr>
									<th className="px-5 py-4 font-normal">
										Name
									</th>
									<th className="px-5 py-4 font-normal">
										Email
									</th>
									<th className="px-5 py-4 font-normal">
										Size
									</th>
									<th className="px-5 py-4 font-normal">
										Joined
									</th>
									<th className="px-5 py-4 text-right font-normal">
										Actions
									</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-white/8">
								{entries.map((entry) =>
									editingId === entry.id ? (
										<tr
											key={entry.id}
											className="bg-white/3">
											<td className="px-5 py-4">
												<input
													value={editFirstName}
													onChange={(event) =>
														setEditFirstName(
															event
																.target
																.value,
														)
													}
													className="h-9 w-full border border-white/12 bg-black/30 px-3 text-sm outline-none transition focus:border-[#ffc3a3]/50"
												/>
											</td>
											<td className="px-5 py-4">
												<input
													value={editEmail}
													onChange={(event) =>
														setEditEmail(
															event
																.target
																.value,
														)
													}
													className="h-9 w-full border border-white/12 bg-black/30 px-3 text-sm outline-none transition focus:border-[#ffc3a3]/50"
												/>
											</td>
											<td className="px-5 py-4">
												<select
													value={editSize}
													onChange={(event) =>
														setEditSize(
															event
																.target
																.value as typeof editSize,
														)
													}
													className="h-9 w-full border border-white/12  px-3 text-sm uppercase outline-none transition focus:border-[#ffc3a3]/50">
													<option
														className="text-black/80"
														value="">
														-
													</option>
													{SIZES.map((size) => (
														<option
															key={size}
															className="text-black/80"
															value={
																size
															}>
															{size}
														</option>
													))}
												</select>
											</td>
											<td className="px-5 py-4 text-white/45">
												{formatDate(
													entry.createdAt,
												)}
											</td>
											<td className="px-5 py-4 text-right">
												<form
													onSubmit={saveEdit}
													className="inline-flex items-center gap-2">
													<button
														type="submit"
														disabled={
															updateMutation.isPending
														}
														className="rounded-full border border-white/20 bg-white/10 px-4 py-2 text-[10px] tracking-[0.14em] uppercase transition hover:bg-white/15 disabled:opacity-60">
														{updateMutation.isPending
															? "Saving..."
															: "Save"}
													</button>
													<button
														type="button"
														onClick={
															cancelEdit
														}
														className="flex size-8 items-center justify-center rounded-full border border-white/15 text-white/60 transition hover:bg-white/8 hover:text-white">
														<X className="size-3.5" />
													</button>
												</form>
											</td>
										</tr>
									) : (
										<tr
											key={entry.id}
											className="transition hover:bg-white/3">
											<td className="px-5 py-4 text-white/85">
												{entry.firstName}
											</td>
											<td className="px-5 py-4">
												<a
													href={`mailto:${entry.email}`}
													className="text-white/60 hover:text-[#ffc3a3]">
													{entry.email}
												</a>
											</td>
											<td className="px-5 py-4 text-white/55 uppercase">
												{entry.preferredSize ?? "-"}
											</td>
											<td className="px-5 py-4 text-white/45">
												{formatDate(
													entry.createdAt,
												)}
											</td>
											<td className="px-5 py-4">
												<div className="flex items-center justify-end gap-2">
													<button
														type="button"
														onClick={() =>
															startEdit(
																entry,
															)
														}
														className="flex size-8 items-center justify-center rounded-full border border-white/15 text-white/60 transition hover:border-[#ffc3a3]/40 hover:bg-[#ffc3a3]/8 hover:text-[#ffc3a3]">
														<Pencil className="size-3.5" />
													</button>
													<button
														type="button"
														disabled={
															deleteMutation.isPending
														}
														onClick={() =>
															handleDelete(
																entry.id,
															)
														}
														className="flex size-8 items-center justify-center rounded-full border border-white/15 text-white/60 transition hover:border-red-400/40 hover:bg-red-400/8 hover:text-red-300 disabled:opacity-60">
														<Trash2 className="size-3.5" />
													</button>
												</div>
											</td>
										</tr>
									),
								)}
							</tbody>
						</table>
						{entries.length === 0 && (
							<p className="px-5 py-16 text-center text-sm text-white/40">
								No waitlist submissions yet.
							</p>
						)}
					</div>
				</section>
			</div>
		</main>
	);
}
