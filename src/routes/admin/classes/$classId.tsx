import { createFileRoute, Link } from "@tanstack/react-router";
import {
	AlertCircle,
	ArrowLeft,
	BookOpen,
	CalendarDays,
	CheckCircle2,
	GraduationCap,
	Users,
	X,
} from "lucide-react";
import { useState } from "react";
import { ClassEnrollmentsPanel } from "#/components/classes/class-enrollments-panel";
import { ClassSubjectsPanel } from "#/components/classes/class-subjects-panel";
import { RouteErrorFallback } from "#/components/route-error-fallback";
import { getClassDetailFn } from "#/servers/classes.functions";
import type { ClassDetailData } from "#/types";

type DetailTab = "subjects" | "students";

export const Route = createFileRoute("/admin/classes/$classId")({
	validateSearch: (search: Record<string, unknown>): { tab?: DetailTab } => {
		if (search.tab === "students" || search.tab === "subjects") {
			return { tab: search.tab };
		}
		return {};
	},
	loader: async ({ params }) => {
		const parsedId = Number(params.classId);
		if (!Number.isInteger(parsedId) || parsedId <= 0) {
			return null;
		}
		return getClassDetailFn({ data: { id: parsedId } });
	},
	head: ({ loaderData }) => ({
		meta: [
			{
				title: loaderData
					? `${loaderData.classRoom.name} — Mapel & Anggota Kelas`
					: "Kelas Tidak Ditemukan — Asisten Guru",
			},
		],
	}),
	errorComponent: ({ error, reset }) => (
		<RouteErrorFallback
			error={error}
			reset={reset}
			title="Gagal Memuat Detail Kelas"
			description="Terjadi kendala saat mengambil data mata pelajaran dan anggota kelas dari database."
		/>
	),
	component: ClassDetailPage,
});

function ClassDetailPage() {
	const detail = Route.useLoaderData();
	const { tab } = Route.useSearch();

	if (!detail) {
		return (
			<div className="island-shell rounded-2xl p-8 text-center space-y-4 rise-in">
				<GraduationCap className="h-10 w-10 mx-auto text-[var(--lagoon-deep)]" />
				<div className="space-y-1">
					<h1 className="display-title text-2xl font-bold text-[var(--sea-ink)]">
						Kelas Tidak Ditemukan
					</h1>
					<p className="text-sm text-[var(--sea-ink-soft)]">
						Data kelas yang Anda akses tidak tersedia atau sudah dihapus.
					</p>
				</div>
				<Link
					to="/admin/classes"
					className="inline-flex items-center gap-2 rounded-xl bg-[var(--lagoon-deep)] px-4 py-2 text-sm font-semibold !text-white no-underline hover:bg-[#246f76]"
				>
					<ArrowLeft className="h-4 w-4 text-white" />
					<span className="text-white">Kembali ke Daftar Kelas</span>
				</Link>
			</div>
		);
	}

	return (
		<ClassDetailContent
			key={detail.classRoom.id}
			detail={detail}
			initialTab={tab ?? "subjects"}
		/>
	);
}

function ClassDetailContent({
	detail,
	initialTab,
}: {
	detail: ClassDetailData;
	initialTab: DetailTab;
}) {
	const [activeTab, setActiveTab] = useState<DetailTab>(initialTab);
	const [errorMessage, setErrorMessage] = useState<string | null>(null);
	const [successMessage, setSuccessMessage] = useState<string | null>(null);

	const {
		classRoom,
		assignedSubjects,
		availableSubjects,
		availableTeachers,
		enrolledStudents,
		availableStudents,
	} = detail;

	function handleFeedback(
		type: "error" | "success" | "clear",
		message?: string,
	) {
		if (type === "clear") {
			setErrorMessage(null);
			setSuccessMessage(null);
			return;
		}
		if (type === "error") {
			setErrorMessage(message ?? null);
			setSuccessMessage(null);
			return;
		}
		setErrorMessage(null);
		setSuccessMessage(message ?? null);
	}

	return (
		<div className="space-y-6 rise-in">
			<section className="island-shell rounded-2xl p-6 sm:p-8 space-y-4">
				<div className="flex flex-wrap items-center justify-between gap-3">
					<Link
						to="/admin/classes"
						className="inline-flex items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--chip-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--sea-ink)] no-underline hover:bg-[var(--link-bg-hover)]"
					>
						<ArrowLeft className="h-3.5 w-3.5 text-[var(--lagoon-deep)]" />
						<span className="text-[var(--sea-ink)]">
							Kembali ke Daftar Kelas
						</span>
					</Link>

					<div className="flex flex-wrap items-center gap-2">
						<Link
							to="/admin/schedules"
							search={{ classId: classRoom.id, termId: classRoom.termId }}
							className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--chip-line)] bg-[var(--chip-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--lagoon-deep)] no-underline hover:bg-[var(--link-bg-hover)]"
						>
							<CalendarDays className="h-3.5 w-3.5" />
							<span>Kelola Jadwal Kelas</span>
						</Link>

						<span className="inline-flex items-center rounded-full border border-[var(--chip-line)] bg-[var(--chip-bg)] px-3 py-1 text-xs font-semibold text-[var(--sea-ink-soft)]">
							KKM Semester: {classRoom.termKkmDefault}
						</span>
					</div>
				</div>

				<div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
					<div className="space-y-2">
						<div className="flex flex-wrap items-center gap-2">
							<h1 className="display-title text-2xl sm:text-3xl font-bold text-[var(--sea-ink)]">
								{classRoom.name}
							</h1>
							<span className="inline-flex items-center rounded-full border border-[var(--line)] bg-white px-2.5 py-0.5 text-xs font-semibold text-[var(--sea-ink)]">
								Tingkat {classRoom.gradeLevel}
							</span>
							{classRoom.termIsActive ? (
								<span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
									<CheckCircle2 className="h-3 w-3" />
									{classRoom.termName}
								</span>
							) : (
								<span className="inline-flex items-center rounded-full border border-[var(--line)] bg-white px-2.5 py-0.5 text-xs font-semibold text-[var(--sea-ink-soft)]">
									{classRoom.termName}
								</span>
							)}
							{classRoom.defaultSheetTab ? (
								<span className="inline-flex items-center rounded-full border border-[var(--line)] bg-white px-2.5 py-0.5 font-mono text-xs text-[var(--sea-ink-soft)]">
									Tab Kelas: {classRoom.defaultSheetTab}
								</span>
							) : null}
						</div>

						<p className="text-sm text-[var(--sea-ink-soft)] max-w-2xl">
							Kelola mata pelajaran, guru pengampu utama, aturan nilai, serta
							daftar santri anggota rombel kelas ini.
						</p>
					</div>

					<div className="rounded-2xl border border-[var(--chip-line)] bg-[var(--chip-bg)] px-4 py-3 shrink-0">
						<p className="text-[11px] font-bold uppercase tracking-wider text-[var(--kicker)]">
							Status Kelas
						</p>
						<div className="mt-1 flex items-center gap-2">
							<GraduationCap className="h-4 w-4 text-[var(--lagoon-deep)] shrink-0" />
							<div className="leading-tight">
								<p className="text-sm font-bold text-[var(--sea-ink)]">
									{assignedSubjects.length} Mata Pelajaran
								</p>
								<p className="text-xs text-[var(--sea-ink-soft)]">
									{enrolledStudents.length} santri terdaftar
								</p>
							</div>
						</div>
					</div>
				</div>

				<div
					role="tablist"
					aria-label="Bagian Pengelolaan Kelas"
					className="flex flex-wrap gap-2 border-t border-[var(--line)] pt-4"
				>
					<button
						type="button"
						role="tab"
						aria-selected={activeTab === "subjects"}
						onClick={() => {
							setActiveTab("subjects");
							handleFeedback("clear");
						}}
						className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
							activeTab === "subjects"
								? "bg-[var(--lagoon-deep)] text-white shadow-sm"
								: "border border-[var(--line)] bg-[var(--chip-bg)] text-[var(--sea-ink)] hover:bg-[var(--link-bg-hover)]"
						}`}
					>
						<BookOpen className="h-4 w-4" />
						<span>Mata Pelajaran &amp; Nilai ({assignedSubjects.length})</span>
					</button>

					<button
						type="button"
						role="tab"
						aria-selected={activeTab === "students"}
						onClick={() => {
							setActiveTab("students");
							handleFeedback("clear");
						}}
						className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
							activeTab === "students"
								? "bg-[var(--lagoon-deep)] text-white shadow-sm"
								: "border border-[var(--line)] bg-[var(--chip-bg)] text-[var(--sea-ink)] hover:bg-[var(--link-bg-hover)]"
						}`}
					>
						<Users className="h-4 w-4" />
						<span>Anggota Kelas / Santri ({enrolledStudents.length})</span>
					</button>
				</div>
			</section>

			{errorMessage ? (
				<div
					role="alert"
					className="flex items-start gap-3 rounded-2xl border border-red-300 bg-red-50/90 px-4 py-3 text-sm text-red-900"
				>
					<AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" />
					<span className="flex-1">{errorMessage}</span>
					<button
						type="button"
						onClick={() => setErrorMessage(null)}
						aria-label="Tutup pesan error"
						className="text-red-700 hover:text-red-900 cursor-pointer"
					>
						<X className="h-4 w-4" />
					</button>
				</div>
			) : null}

			{successMessage ? (
				<output className="flex items-start gap-3 rounded-2xl border border-emerald-300 bg-emerald-50/90 px-4 py-3 text-sm text-emerald-900">
					<CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-700" />
					<span className="flex-1">{successMessage}</span>
					<button
						type="button"
						onClick={() => setSuccessMessage(null)}
						aria-label="Tutup notifikasi"
						className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
					>
						<X className="h-4 w-4" />
					</button>
				</output>
			) : null}

			{activeTab === "subjects" ? (
				<ClassSubjectsPanel
					classRoom={classRoom}
					assignedSubjects={assignedSubjects}
					availableSubjects={availableSubjects}
					availableTeachers={availableTeachers}
					onFeedback={handleFeedback}
				/>
			) : (
				<ClassEnrollmentsPanel
					classRoom={classRoom}
					enrolledStudents={enrolledStudents}
					availableStudents={availableStudents}
					onFeedback={handleFeedback}
				/>
			)}
		</div>
	);
}
