import { createFileRoute, Link } from "@tanstack/react-router";
import {
	ArrowRight,
	BookText,
	CalendarDays,
	CheckCircle2,
	ClipboardList,
	HeartHandshake,
	Search,
	UserRound,
	Users,
} from "lucide-react";
import { useMemo, useState } from "react";
import { RouteErrorFallback } from "#/components/route-error-fallback";
import { formatIndonesianDate, getSessionStatusLabel } from "#/constants";
import { getAdminSessionsOverviewFn } from "#/servers/teaching-sessions.functions";

export const Route = createFileRoute("/admin/sessions/")({
	loader: () => getAdminSessionsOverviewFn(),
	head: () => ({
		meta: [
			{
				title: "Monitoring Jurnal Mengajar — Asisten Guru",
			},
		],
	}),
	errorComponent: ({ error, reset }) => (
		<RouteErrorFallback
			error={error}
			reset={reset}
			title="Gagal Memuat Jurnal Mengajar"
			description="Terjadi kendala saat mengambil data pertemuan mengajar lintas guru."
		/>
	),
	component: AdminSessionsPage,
});

function AdminSessionsPage() {
	const data = Route.useLoaderData();

	const [filterTermId, setFilterTermId] = useState(
		data.activeTerm ? String(data.activeTerm.id) : "all",
	);
	const [filterTeacherId, setFilterTeacherId] = useState("all");
	const [filterClassId, setFilterClassId] = useState("all");
	const [filterStatus, setFilterStatus] = useState("all");
	const [searchQuery, setSearchQuery] = useState("");

	const filterClasses = useMemo(() => {
		if (filterTermId === "all") {
			return data.classes;
		}
		return data.classes.filter((cls) => String(cls.termId) === filterTermId);
	}, [data.classes, filterTermId]);

	const filteredSessions = useMemo(() => {
		const keyword = searchQuery.trim().toLowerCase();
		return data.sessions.filter((item) => {
			if (filterTermId !== "all" && String(item.termId) !== filterTermId) {
				return false;
			}
			if (filterTeacherId !== "all" && item.teacherId !== filterTeacherId) {
				return false;
			}
			if (filterClassId !== "all" && String(item.classId) !== filterClassId) {
				return false;
			}
			if (filterStatus === "approved" && item.status !== "approved") {
				return false;
			}
			if (filterStatus === "draft" && item.status === "approved") {
				return false;
			}
			if (!keyword) {
				return true;
			}
			return (
				item.className.toLowerCase().includes(keyword) ||
				item.subjectName.toLowerCase().includes(keyword) ||
				(item.teacherName?.toLowerCase().includes(keyword) ?? false) ||
				item.topicTitles.some((title) => title.toLowerCase().includes(keyword))
			);
		});
	}, [
		data.sessions,
		filterTermId,
		filterTeacherId,
		filterClassId,
		filterStatus,
		searchQuery,
	]);

	const summary = useMemo(() => {
		let approved = 0;
		let draft = 0;
		for (const item of filteredSessions) {
			if (item.status === "approved") approved += 1;
			else draft += 1;
		}
		return { total: filteredSessions.length, approved, draft };
	}, [filteredSessions]);

	return (
		<div className="space-y-6 rise-in">
			<section className="island-shell rounded-2xl p-6 sm:p-8 space-y-4">
				<div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
					<div className="space-y-2">
						<span className="island-kicker inline-flex items-center gap-1.5">
							<ClipboardList className="h-3.5 w-3.5" />
							Monitoring Akademik
						</span>
						<h1 className="display-title text-2xl sm:text-3xl font-bold text-[var(--sea-ink)]">
							Monitoring Jurnal Mengajar
						</h1>
						<p className="text-sm sm:text-base text-[var(--sea-ink-soft)] max-w-2xl">
							Pantau keterlaksanaan pertemuan mengajar, presensi santri, catatan
							akhlak, dan materi ajar lintas seluruh guru dan kelas.
						</p>
					</div>

					<Link
						to="/guru/sessions"
						className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[var(--lagoon-deep)] px-4 py-2.5 text-sm font-semibold !text-white no-underline shadow-sm hover:bg-[#246f76] self-start"
					>
						<ClipboardList className="h-4 w-4 text-white" />
						<span className="text-white">Buka Pertemuan Baru</span>
					</Link>
				</div>

				<div className="grid gap-3 sm:grid-cols-3 border-t border-[var(--line)] pt-4">
					<div className="rounded-xl border border-[var(--line)] bg-[var(--chip-bg)] p-3.5">
						<p className="text-xs font-semibold text-[var(--sea-ink-soft)]">
							Total Pertemuan (Filter)
						</p>
						<p className="mt-1 text-2xl font-bold text-[var(--sea-ink)]">
							{summary.total}
						</p>
					</div>
					<div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
						<p className="text-xs font-semibold text-emerald-800">Disahkan</p>
						<p className="mt-1 text-2xl font-bold text-emerald-900">
							{summary.approved}
						</p>
					</div>
					<div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5">
						<p className="text-xs font-semibold text-amber-800">
							Draf / Sedang Diisi
						</p>
						<p className="mt-1 text-2xl font-bold text-amber-900">
							{summary.draft}
						</p>
					</div>
				</div>
			</section>

			<section className="island-shell rounded-2xl p-6 space-y-4">
				<div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
					<div className="flex flex-wrap gap-2">
						<select
							aria-label="Filter semester"
							value={filterTermId}
							onChange={(e) => {
								setFilterTermId(e.target.value);
								setFilterClassId("all");
							}}
							className="rounded-xl border border-[var(--line)] bg-white/90 px-3 py-1.5 text-xs font-semibold text-[var(--sea-ink)] focus:border-[var(--lagoon-deep)] focus:outline-none"
						>
							<option value="all">Semua Semester</option>
							{data.terms.map((term) => (
								<option key={term.id} value={String(term.id)}>
									{term.name}
									{term.isActive ? " (Aktif)" : ""}
								</option>
							))}
						</select>

						<select
							aria-label="Filter guru"
							value={filterTeacherId}
							onChange={(e) => setFilterTeacherId(e.target.value)}
							className="rounded-xl border border-[var(--line)] bg-white/90 px-3 py-1.5 text-xs font-semibold text-[var(--sea-ink)] focus:border-[var(--lagoon-deep)] focus:outline-none"
						>
							<option value="all">Semua Guru</option>
							{data.teachers.map((teacher) => (
								<option key={teacher.id} value={teacher.id}>
									{teacher.name}
								</option>
							))}
						</select>

						<select
							aria-label="Filter kelas"
							value={filterClassId}
							onChange={(e) => setFilterClassId(e.target.value)}
							className="rounded-xl border border-[var(--line)] bg-white/90 px-3 py-1.5 text-xs font-semibold text-[var(--sea-ink)] focus:border-[var(--lagoon-deep)] focus:outline-none"
						>
							<option value="all">Semua Kelas</option>
							{filterClasses.map((cls) => (
								<option key={cls.id} value={String(cls.id)}>
									{cls.name}
								</option>
							))}
						</select>

						<select
							aria-label="Filter status"
							value={filterStatus}
							onChange={(e) => setFilterStatus(e.target.value)}
							className="rounded-xl border border-[var(--line)] bg-white/90 px-3 py-1.5 text-xs font-semibold text-[var(--sea-ink)] focus:border-[var(--lagoon-deep)] focus:outline-none"
						>
							<option value="all">Semua Status</option>
							<option value="approved">Disahkan</option>
							<option value="draft">Draf / Sedang Diisi</option>
						</select>
					</div>

					<div className="relative w-full lg:w-64">
						<Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sea-ink-soft)]" />
						<input
							type="search"
							value={searchQuery}
							onChange={(e) => setSearchQuery(e.target.value)}
							placeholder="Cari guru, kelas, mapel..."
							aria-label="Cari jurnal mengajar"
							className="w-full rounded-xl border border-[var(--line)] bg-white/90 py-2 pl-9 pr-3 text-xs text-[var(--sea-ink)] focus:border-[var(--lagoon-deep)] focus:outline-none"
						/>
					</div>
				</div>

				{data.sessions.length === 0 ? (
					<div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--chip-bg)] p-8 text-center space-y-2">
						<ClipboardList className="h-8 w-8 mx-auto text-[var(--lagoon-deep)]" />
						<p className="text-sm font-bold text-[var(--sea-ink)]">
							Belum ada jurnal pertemuan tercatat
						</p>
						<p className="text-xs text-[var(--sea-ink-soft)]">
							Pertemuan yang dimulai oleh guru dari jadwal harian akan tampil di
							sini secara otomatis.
						</p>
					</div>
				) : filteredSessions.length === 0 ? (
					<div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--chip-bg)] p-6 text-center text-xs text-[var(--sea-ink-soft)]">
						Tidak ada jurnal yang cocok dengan filter.{" "}
						<button
							type="button"
							onClick={() => {
								setFilterTermId("all");
								setFilterTeacherId("all");
								setFilterClassId("all");
								setFilterStatus("all");
								setSearchQuery("");
							}}
							className="font-semibold text-[var(--lagoon-deep)] hover:underline cursor-pointer"
						>
							Reset semua filter
						</button>
					</div>
				) : (
					<div className="space-y-3">
						{filteredSessions.map((item) => {
							const isApproved = item.status === "approved";
							return (
								<article
									key={item.id}
									className="rounded-2xl border border-[var(--line)] bg-[var(--chip-bg)] p-4 space-y-3"
								>
									<div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
										<div className="space-y-1.5">
											<div className="flex flex-wrap items-center gap-2">
												<span className="inline-flex items-center gap-1 rounded-lg border border-[var(--chip-line)] bg-white px-2.5 py-0.5 text-xs font-bold text-[var(--lagoon-deep)]">
													<CalendarDays className="h-3.5 w-3.5" />
													{formatIndonesianDate(item.sessionDate)}
												</span>
												{item.meetingNo !== null ? (
													<span className="rounded-full border border-[var(--line)] bg-white px-2.5 py-0.5 text-xs font-semibold text-[var(--sea-ink)]">
														Ke-{item.meetingNo}
													</span>
												) : null}
												<span
													className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
														isApproved
															? "bg-emerald-100 text-emerald-800"
															: "bg-amber-100 text-amber-900"
													}`}
												>
													{isApproved ? (
														<CheckCircle2 className="h-3 w-3" />
													) : null}
													{getSessionStatusLabel(item.status)}
												</span>
											</div>

											<h2 className="text-base font-bold text-[var(--sea-ink)]">
												{item.subjectName}{" "}
												<span className="font-semibold text-[var(--sea-ink-soft)]">
													&bull; {item.className}
												</span>
											</h2>

											<div className="flex flex-wrap items-center gap-2 text-xs text-[var(--sea-ink-soft)]">
												<span className="inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-white px-2.5 py-0.5">
													<UserRound className="h-3 w-3 text-[var(--lagoon-deep)]" />
													{item.teacherName ?? "Guru"}
												</span>
												<span className="rounded-full border border-[var(--line)] bg-white px-2.5 py-0.5">
													{item.termName}
												</span>
											</div>

											{item.topicTitles.length > 0 ? (
												<p className="text-xs text-[var(--sea-ink-soft)]">
													Materi: {item.topicTitles.join(", ")}
												</p>
											) : null}
										</div>

										<Link
											to="/guru/sessions/$sessionId"
											params={{ sessionId: String(item.id) }}
											className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[var(--lagoon-deep)] px-3.5 py-2 text-xs font-semibold !text-white no-underline hover:bg-[#246f76]"
										>
											<span className="text-white">Buka Jurnal</span>
											<ArrowRight className="h-3.5 w-3.5 text-white" />
										</Link>
									</div>

									<div className="flex flex-wrap items-center gap-2 text-xs text-[var(--sea-ink-soft)]">
										<span className="inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-white px-2.5 py-0.5">
											<Users className="h-3 w-3 text-emerald-700" />
											Hadir: {item.attendance.present}/
											{item.attendance.totalEnrolled}
											{item.attendance.sick +
												item.attendance.permission +
												item.attendance.absent >
											0
												? ` (S:${item.attendance.sick} I:${item.attendance.permission} A:${item.attendance.absent})`
												: ""}
										</span>
										<span className="inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-white px-2.5 py-0.5">
											<HeartHandshake className="h-3 w-3 text-[var(--lagoon-deep)]" />
											Akhlak: +{item.behaviorPositiveCount} / -
											{item.behaviorNegativeCount}
										</span>
										<span className="inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-white px-2.5 py-0.5">
											<BookText className="h-3 w-3 text-[var(--palm)]" />
											Materi: {item.topicCount}
										</span>
									</div>
								</article>
							);
						})}
					</div>
				)}
			</section>
		</div>
	);
}
