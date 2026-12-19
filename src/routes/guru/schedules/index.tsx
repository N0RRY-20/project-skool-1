import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, CalendarDays, Clock, MapPin, Users } from "lucide-react";
import { useMemo, useState } from "react";
import {
	formatScheduleTimeLabel,
	getCurrentIsoDayOfWeek,
	SCHEDULE_DAYS,
} from "#/constants";
import { getMyTeacherWorkspaceFn } from "#/servers/schedules.functions";
import type { TeacherScheduleItem } from "#/types";

export const Route = createFileRoute("/guru/schedules/")({
	loader: () => getMyTeacherWorkspaceFn(),
	head: () => ({
		meta: [
			{
				title: "Jadwal Mengajar — Area Guru",
			},
		],
	}),
	component: GuruSchedulesPage,
});

function GuruSchedulesPage() {
	const data = Route.useLoaderData();
	const todayIso = getCurrentIsoDayOfWeek();

	const [filterTermId, setFilterTermId] = useState(
		data.activeTerm ? String(data.activeTerm.id) : "all",
	);
	const [filterDay, setFilterDay] = useState("all");
	const [filterClassId, setFilterClassId] = useState("all");

	const availableClasses = useMemo(() => {
		const map = new Map<number, string>();
		for (const item of data.schedules) {
			if (filterTermId !== "all" && String(item.termId) !== filterTermId) {
				continue;
			}
			map.set(item.classId, item.className);
		}
		return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
	}, [data.schedules, filterTermId]);

	const filteredSchedules = useMemo(() => {
		return data.schedules.filter((item) => {
			if (filterTermId !== "all" && String(item.termId) !== filterTermId) {
				return false;
			}
			if (filterDay !== "all" && String(item.dayOfWeek) !== filterDay) {
				return false;
			}
			if (filterClassId !== "all" && String(item.classId) !== filterClassId) {
				return false;
			}
			return true;
		});
	}, [data.schedules, filterTermId, filterDay, filterClassId]);

	const groupedByDay = useMemo(() => {
		const map = new Map<number, TeacherScheduleItem[]>();
		for (const item of filteredSchedules) {
			const list = map.get(item.dayOfWeek) ?? [];
			list.push(item);
			map.set(item.dayOfWeek, list);
		}
		return SCHEDULE_DAYS.map((day) => ({
			...day,
			items: map.get(day.value) ?? [],
		})).filter((group) => group.items.length > 0);
	}, [filteredSchedules]);

	return (
		<div className="space-y-6 rise-in">
			<section className="island-shell rounded-2xl p-6 sm:p-8 space-y-4">
				<div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
					<div className="space-y-2">
						<span className="island-kicker inline-flex items-center gap-1.5">
							<CalendarDays className="h-3.5 w-3.5" />
							Jadwal Pribadi Guru
						</span>
						<h1 className="display-title text-2xl sm:text-3xl font-bold text-[var(--sea-ink)]">
							Jadwal Mengajar Saya
						</h1>
						<p className="text-sm sm:text-base text-[var(--sea-ink-soft)]">
							Seluruh slot mengajar Senin–Ahad di mana Anda tercatat sebagai
							pengampu utama maupun guru pengganti.
						</p>
					</div>

					<div className="rounded-2xl border border-[var(--chip-line)] bg-[var(--chip-bg)] px-4 py-3 shrink-0">
						<p className="text-[11px] font-bold uppercase tracking-wider text-[var(--kicker)]">
							Total Tampil
						</p>
						<p className="mt-1 text-lg font-bold text-[var(--sea-ink)]">
							{filteredSchedules.length} Slot / Minggu
						</p>
					</div>
				</div>

				<div className="flex flex-wrap gap-2 border-t border-[var(--line)] pt-4">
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
						aria-label="Filter hari"
						value={filterDay}
						onChange={(e) => setFilterDay(e.target.value)}
						className="rounded-xl border border-[var(--line)] bg-white/90 px-3 py-1.5 text-xs font-semibold text-[var(--sea-ink)] focus:border-[var(--lagoon-deep)] focus:outline-none"
					>
						<option value="all">Semua Hari</option>
						{SCHEDULE_DAYS.map((day) => (
							<option key={day.value} value={String(day.value)}>
								{day.label}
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
						{availableClasses.map((cls) => (
							<option key={cls.id} value={String(cls.id)}>
								{cls.name}
							</option>
						))}
					</select>
				</div>
			</section>

			<section className="island-shell rounded-2xl p-6 space-y-5">
				{data.schedules.length === 0 ? (
					<div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--chip-bg)] p-8 text-center space-y-2">
						<CalendarDays className="h-8 w-8 mx-auto text-[var(--lagoon-deep)]" />
						<p className="text-sm font-bold text-[var(--sea-ink)]">
							Belum ada jadwal mengajar untuk akun Anda
						</p>
						<p className="text-xs text-[var(--sea-ink-soft)] max-w-md mx-auto">
							Setelah Admin menetapkan Anda sebagai pengampu mapel atau guru
							pengganti dan menyusun slot jadwal, daftar akan otomatis tampil di
							sini.
						</p>
					</div>
				) : groupedByDay.length === 0 ? (
					<div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--chip-bg)] p-6 text-center space-y-1.5">
						<p className="text-sm font-bold text-[var(--sea-ink)]">
							Tidak ada jadwal yang sesuai filter
						</p>
						<button
							type="button"
							onClick={() => {
								setFilterTermId("all");
								setFilterDay("all");
								setFilterClassId("all");
							}}
							className="text-xs font-semibold text-[var(--lagoon-deep)] hover:underline cursor-pointer"
						>
							Reset semua filter
						</button>
					</div>
				) : (
					groupedByDay.map((group) => {
						const isToday = group.value === todayIso;
						return (
							<div key={group.value} className="space-y-3">
								<div className="flex items-center justify-between gap-2 border-b border-[var(--line)] pb-1.5">
									<div className="flex items-center gap-2">
										<h2 className="text-base font-bold text-[var(--sea-ink)]">
											{group.label}
										</h2>
										{isToday ? (
											<span className="rounded-full bg-[var(--palm)] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
												Hari Ini
											</span>
										) : null}
									</div>
									<span className="rounded-full border border-[var(--chip-line)] bg-[var(--chip-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--lagoon-deep)]">
										{group.items.length} slot
									</span>
								</div>

								<div className="grid gap-3 md:grid-cols-2">
									{group.items.map((item) => (
										<article
											key={item.id}
											className={`rounded-2xl border p-4 space-y-2 ${
												isToday
													? "border-[var(--palm)]/40 bg-white shadow-sm"
													: "border-[var(--line)] bg-[var(--chip-bg)]"
											}`}
										>
											<div className="flex flex-wrap items-center justify-between gap-2">
												<span className="inline-flex items-center gap-1 rounded-lg border border-[var(--chip-line)] bg-white px-2.5 py-0.5 text-xs font-bold text-[var(--lagoon-deep)]">
													<Clock className="h-3.5 w-3.5" />
													{formatScheduleTimeLabel(item)}
												</span>
												{item.isTeacherOverride ? (
													<span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
														Pengganti / Override
													</span>
												) : (
													<span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
														Pengampu Utama
													</span>
												)}
											</div>

											<div>
												<h3 className="text-base font-bold text-[var(--sea-ink)]">
													{item.subjectName}
												</h3>
												<p className="text-xs font-semibold text-[var(--sea-ink-soft)]">
													{item.className} (Tingkat {item.gradeLevel})
													{!item.termIsActive ? ` • ${item.termName}` : ""}
												</p>
											</div>

											<div className="flex flex-wrap items-center gap-2 text-xs text-[var(--sea-ink-soft)]">
												<span className="inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-white px-2.5 py-0.5">
													<Users className="h-3 w-3 text-[var(--lagoon-deep)]" />
													{item.enrollmentCount} santri
												</span>
												{item.room ? (
													<span className="inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-white px-2.5 py-0.5">
														<MapPin className="h-3 w-3 text-[var(--palm)]" />
														{item.room}
													</span>
												) : null}
											</div>

											{item.notes ? (
												<p className="text-xs text-[var(--sea-ink-soft)]">
													Catatan: {item.notes}
												</p>
											) : null}

											<div className="pt-1">
												<Link
													to="/guru/sessions"
													search={{
														scheduleId: item.id,
														classSubjectId: item.classSubjectId,
													}}
													className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--chip-line)] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--lagoon-deep)] no-underline hover:bg-[var(--link-bg-hover)]"
												>
													<span>Mulai / Buka Pertemuan</span>
													<ArrowRight className="h-3.5 w-3.5" />
												</Link>
											</div>
										</article>
									))}
								</div>
							</div>
						);
					})
				)}
			</section>
		</div>
	);
}
