import { sql } from "drizzle-orm";
import {
	bigint,
	check,
	index,
	integer,
	jsonb,
	pgTable,
	text,
	timestamp,
} from "drizzle-orm/pg-core";
import { idColumn, timestamps } from "./common";
import { aiJobStatusEnum, aiJobTypeEnum } from "./enums";

export const aiJobs = pgTable(
	"ai_jobs",
	{
		id: idColumn(),
		jobType: aiJobTypeEnum("job_type").notNull(),
		refTable: text("ref_table"),
		refId: bigint("ref_id", { mode: "number" }),
		status: aiJobStatusEnum("status").default("queued").notNull(),
		priority: integer("priority").default(0).notNull(),
		payloadJson: jsonb("payload_json")
			.$type<Record<string, unknown>>()
			.default(sql`'{}'::jsonb`)
			.notNull(),
		resultSummary: text("result_summary"),
		errorMessage: text("error_message"),
		retryCount: integer("retry_count").default(0).notNull(),
		maxRetries: integer("max_retries").default(3).notNull(),
		startedAt: timestamp("started_at", { withTimezone: true }),
		finishedAt: timestamp("finished_at", { withTimezone: true }),
		...timestamps,
	},
	(table) => [
		// Partial index untuk antrean serial VPS: ambil job queued berprioritas tertinggi lebih dulu.
		index("ai_jobs_queued_pickup_idx")
			.on(table.priority.desc(), table.createdAt.asc())
			.where(sql`${table.status} = 'queued'`),
		index("ai_jobs_ref_idx").on(table.refTable, table.refId),
		index("ai_jobs_status_created_idx").on(table.status, table.createdAt),
		check(
			"ai_jobs_retry_counts_valid",
			sql`${table.retryCount} >= 0 and ${table.maxRetries} >= 0 and ${table.retryCount} <= ${table.maxRetries}`,
		),
		check(
			"ai_jobs_ref_pair_valid",
			sql`(${table.refTable} is null) = (${table.refId} is null)`,
		),
	],
);
