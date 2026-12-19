import { Link, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
	CheckCheck,
	CheckCircle2,
	Save,
	Search,
	UserCheck,
	Users,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { QUICK_ATTENDANCE_OPTIONS } from "#/constants";
import { saveSessionAttendanceFn } from "#/servers/teaching-sessions.functions";
import type { SessionAttendanceRow } from "#/types";
import { getErrorMessage } from "#/utils/error";

type AttendanceStatus = SessionAttendanceRow["status"];

const STATUS_BUTTON_STYLES: Record<
	Exclude<AttendanceStatus, "unmentioned">,
	{ active: string; inactive: string }
> = {
	present: {
		active: "border-emerald-600 bg-emerald-600 text-white",
		inactive:
			"border-[var(--line)] bg-white text-emerald-800 hover:bg-emerald-50",
	},
	sick: {
		active: "border-sky-600 bg-sky-600 text-white",
		inactive: "border-[var(--line)] bg-white text-sky-800 hover:bg-sky-50",
	},
	permission: {
		active: "border-indigo-600 bg-indigo-600 text-white",
		inactive:
			"border-[var(--line)] bg-white text-indigo-800 hover:bg-indigo-50",
	},
	absent: {
		active: "border-red-600 bg-red-600 text-white",
		inactive: "border-[var(--line)] bg-white text-red-700 hover:bg-red-50",
	},
	late: {
		active: "border-amber-600 bg-amber-600 text-white",
		inactive: "border-[var(--line)] bg-white text-amber-800 hover:bg-amber-50",
	},
};

interface SessionAttendancePanelProps {
	sessionId: number;
	classId: number | null;
	isApproved: boolean;
	canEdit: boolean;
	canManageClass: boolean;
	attendanceRows: SessionAttendanceRow[];
	onFeedback: (type: "error" | "success" | "clear", message?: string) => void;
}

export function SessionAttendancePanel({
	sessionId,
	classId,
	isApproved,
	canEdit,
	canManageClass,
	attendanceRows,
	onFeedback,
}: SessionAttendancePanelProps) {
	const router = useRouter();
	const saveAttendance = useServerFn(saveSessionAttendanceFn);

	const [statusByStudent, setStatusByStudent] = useState<
		Record<number, AttendanceStatus>
	>(() =>
		Object.fromEntries(
			attendanceRows.map((row) => [row.studentId, row.status]),
		),
	);
	const [searchQuery, setSearchQuery] = useState("");
	const [isSaving, setIsSaving] = useState(false);

	useEffect(() => {
		setStatusByStudent(
			Object.fromEntries(
				attendanceRows.map((row) => [row.studentId, row.status]),
			),
		);
	}, [attendanceRows]);

	const readOnly = isApproved || !canEdit;

	const isDirty = useMemo(
		() =>
			attendanceRows.some(
				(row) => (statusByStudent[row.studentId] ?? row.status) !== row.status,
			),
		[attendanceRows, statusByStudent],
	);

	const summary = useMemo(() => {
		const counts = {
			total: attendanceRows.length,
			present: 0,
			sick: 0,
			permission: 0,
			absent: 0,
			late: 0,
			unmentioned: 0,
		};
		for (const row of attendanceRows) {
			const status = statusByStudent[row.studentId] ?? row.status;
			counts[status] += 1;
		}
		return counts;
	}, [attendanceRows, statusByStudent]);

	const filteredRows = useMemo(() => {
		const keyword = searchQuery.trim().toLowerCase();
		if (!keyword) {
			return attendanceRows;
		}
		return attendanceRows.filter(
			(row) =>
				row.studentName.toLowerCase().includes(keyword) ||
				String(row.rollNumber ?? "").includes(keyword),
		);
	}, [attendanceRows, searchQuery]);

	function markAllPresent() {
		if (readOnly) return;
		const next: Record<number, AttendanceStatus> = {};
		for (const row of attendanceRows) {
			next[row.studentId] = "present";
		}
		setStatusByStudent(next);
	}

	function fillEmptyPresent() {
		if (readOnly) return;
		setStatusByStudent((prev) => {
			const next = { ...prev };
			for (const row of attendanceRows) {
				const current = prev[row.studentId] ?? row.status;
				if (current === "unmentioned") {
					next[row.studentId] = "present";
				}
			}
			return next;
		});
	}

	async function handleSave() {
		if (readOnly || attendanceRows.length === 0) return;
		onFeedback("clear");
		setIsSaving(true);

		try {
			const records = attendanceRows.map((row) => ({
				studentId: row.studentId,
				status: statusByStudent[row.studentId] ?? row.status,
			}));

			const result = await saveAttendance({
				data: {
					sessionId,
					records,
				},
			});

			if (!result.success) {
				onFeedback("error", result.error);
				return;
			}

			await router.invalidate({ sync: true });
			onFeedback(
				"success",
				`Absensi ${result.data.savedCount} santri berhasil disimpan.`,
			);
		} catch (error) {
			onFeedback(
				"error",
				getErrorMessage(error, "Gagal menyimpan absensi santri."),
			);
		} finally {
			setIsSaving(false);
		}
	}

	if (attendanceRows.length === 0) {
		return (
			<section className="island-shell rounded-2xl p-8 text-center space-y-3">
				<Users className="h-9 w-9 mx-auto text-[var(--lagoon-deep)]" />
				<div className="space-y-1">
					<h2 className="text-lg font-bold text-[var(--sea-ink)]">
						Belum Ada Santri Terdaftar di Kelas Ini
					</h2>
					<p className="text-sm text-[var(--sea-ink-soft)] max-w-md mx-auto">
						Daftarkan santri ke rombel kelas terlebih dahulu agar daftar absensi
						dapat muncul di pertemuan ini.
					</p>
				</div>
				{canManageClass && classId !== null ? (
					<Link
						to="/admin/classes/$classId"
						params={{ classId: String(classId) }}
						search={{ tab: "students" }}
						className="inline-flex items-center gap-2 rounded-xl bg-[var(--lagoon-deep)] px-4 py-2 text-sm font-semibold !text-white no-underline hover:bg-[#246f76]"
					>
						<span>Kelola Anggota Kelas &rarr;</span>
					</Link>
				) : null}
			</section>
		);
	}

	return (
		<section
			aria-label="Absensi Santri"
			className="island-shell rounded-2xl p-6 space-y-5"
		>
			<div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
				<div className="space-y-1">
					<h2 className="text-lg font-bold text-[var(--sea-ink)]">
						Presensi Kehadiran Santri
					</h2>
					<p className="text-xs text-[var(--sea-ink-soft)]">
						{readOnly
							? isApproved
								? "Pertemuan sudah disahkan. Buka kembali pertemuan untuk mengubah absensi."
								: "Mode baca saja — hanya pembuat pertemuan atau Admin yang dapat mengubah absensi."
							: "Gunakan tombol cepat untuk menandai semua hadir lalu sesuaikan santri yang sakit, izin, alpa, atau terlambat."}
					</p>
				</div>

				{!readOnly ? (
					<div className="flex flex-wrap items-center gap-2">
						<button
							type="button"
							onClick={markAllPresent}
							className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 cursor-pointer"
						>
							<CheckCheck className="h-3.5 w-3.5" />
							<span>Tandai Semua Hadir</span>
						</button>

						<button
							type="button"
							onClick={fillEmptyPresent}
							disabled={summary.unmentioned === 0}
							className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-white px-3 py-2 text-xs font-semibold text-[var(--sea-ink)] hover:bg-[var(--link-bg-hover)] disabled:opacity-45 cursor-pointer"
						>
							<UserCheck className="h-3.5 w-3.5 text-[var(--lagoon-deep)]" />
							<span>Isi yang Kosong &rarr; Hadir</span>
						</button>

						<button
							type="button"
							onClick={() => void handleSave()}
							disabled={isSaving}
							className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--lagoon-deep)] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#246f76] disabled:opacity-60 cursor-pointer"
						>
							<Save className="h-3.5 w-3.5 text-white" />
							<span>{isSaving ? "Menyimpan..." : "Simpan Absensi"}</span>
						</button>
					</div>
				) : null}
			</div>

			<div className="flex flex-wrap items-center gap-2 text-xs">
				<span className="inline-flex items-center rounded-full border border-[var(--line)] bg-white px-3 py-1 font-semibold text-[var(--sea-ink)]">
					Total: {summary.total}
				</span>
				<span className="inline-flex items-center rounded-full bg-emerald-100 px-3 py-1 font-semibold text-emerald-800">
					Hadir: {summary.present}
				</span>
				<span className="inline-flex items-center rounded-full bg-sky-100 px-3 py-1 font-semibold text-sky-800">
					Sakit: {summary.sick}
				</span>
				<span className="inline-flex items-center rounded-full bg-indigo-100 px-3 py-1 font-semibold text-indigo-800">
					Izin: {summary.permission}
				</span>
				<span className="inline-flex items-center rounded-full bg-red-100 px-3 py-1 font-semibold text-red-800">
					Alpa: {summary.absent}
				</span>
				<span className="inline-flex items-center rounded-full bg-amber-100 px-3 py-1 font-semibold text-amber-800">
					Terlambat: {summary.late}
				</span>
				{summary.unmentioned > 0 ? (
					<span className="inline-flex items-center rounded-full border border-dashed border-[var(--line)] bg-[var(--chip-bg)] px-3 py-1 font-semibold text-[var(--sea-ink-soft)]">
						Belum Diabsen: {summary.unmentioned}
					</span>
				) : (
					<span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 font-semibold text-emerald-700 border border-emerald-200">
						<CheckCircle2 className="h-3.5 w-3.5" />
						Lengkap
					</span>
				)}
				{isDirty && !readOnly ? (
					<span className="inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-3 py-1 font-bold text-amber-900">
						Belum disimpan
					</span>
				) : null}
			</div>

			<div className="relative w-full sm:w-72">
				<Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sea-ink-soft)]" />
				<input
					type="search"
					value={searchQuery}
					onChange={(e) => setSearchQuery(e.target.value)}
					placeholder="Cari nama atau nomor absen..."
					aria-label="Cari santri pada daftar absensi"
					className="w-full rounded-xl border border-[var(--line)] bg-white/90 py-2 pl-9 pr-3 text-xs text-[var(--sea-ink)] placeholder:text-[var(--sea-ink-soft)]/60 focus:border-[var(--lagoon-deep)] focus:outline-none focus:ring-2 focus:ring-[var(--lagoon)]/30"
				/>
			</div>

			{filteredRows.length === 0 ? (
				<div className="rounded-xl border border-dashed border-[var(--line)] bg-[var(--chip-bg)] p-6 text-center text-xs text-[var(--sea-ink-soft)]">
					Tidak ada santri yang cocok dengan pencarian "{searchQuery}".
				</div>
			) : (
				<div className="space-y-2.5">
					{filteredRows.map((row) => {
						const currentStatus = statusByStudent[row.studentId] ?? row.status;
						return (
							<div
								key={row.studentId}
								className="flex flex-col gap-3 rounded-2xl border border-[var(--line)] bg-[var(--chip-bg)] p-3.5 sm:flex-row sm:items-center sm:justify-between"
							>
								<div className="flex flex-wrap items-center gap-2 min-w-0">
									<span className="inline-flex items-center rounded-lg border border-[var(--chip-line)] bg-white px-2.5 py-0.5 font-mono text-xs font-bold text-[var(--lagoon-deep)] shrink-0">
										{row.rollNumber !== null ? `No. ${row.rollNumber}` : "-"}
									</span>
									<span className="text-sm font-bold text-[var(--sea-ink)]">
										{row.studentName}
									</span>
									<span className="rounded-full border border-[var(--line)] bg-white px-2 py-0.5 text-[11px] font-semibold text-[var(--sea-ink-soft)]">
										{row.studentGender === "M" ? "L" : "P"}
									</span>
									{row.studentIsMaLoncatan ? (
										<span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-900">
											MA Loncatan
										</span>
									) : null}
								</div>

								<div className="flex flex-wrap items-center gap-1.5 shrink-0">
									{QUICK_ATTENDANCE_OPTIONS.map((option) => {
										const isSelected = currentStatus === option.value;
										const palette = STATUS_BUTTON_STYLES[option.value];
										return (
											<button
												key={option.value}
												type="button"
												disabled={readOnly}
												aria-pressed={isSelected}
												onClick={() =>
													setStatusByStudent((prev) => ({
														...prev,
														[row.studentId]: option.value,
													}))
												}
												className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-65 disabled:cursor-not-allowed cursor-pointer ${
													isSelected ? palette.active : palette.inactive
												}`}
											>
												{option.label}
											</button>
										);
									})}
								</div>
							</div>
						);
					})}
				</div>
			)}

			{!readOnly ? (
				<div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] pt-4">
					<p className="text-xs text-[var(--sea-ink-soft)]">
						{isDirty
							? "Ada perubahan absensi yang belum disimpan."
							: "Seluruh perubahan absensi sudah tersimpan."}
					</p>
					<button
						type="button"
						onClick={() => void handleSave()}
						disabled={isSaving}
						className="inline-flex items-center gap-2 rounded-xl bg-[var(--lagoon-deep)] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#246f76] disabled:opacity-60 cursor-pointer"
					>
						<Save className="h-4 w-4 text-white" />
						<span>{isSaving ? "Menyimpan..." : "Simpan Absensi"}</span>
					</button>
				</div>
			) : null}
		</section>
	);
}
