import {
	bigint,
	index,
	jsonb,
	pgTable,
	text,
	timestamp,
} from "drizzle-orm/pg-core";
import { aiJobs } from "./ai-jobs";
import { idColumn } from "./common";
import { auditActionEnum, auditActorEnum } from "./enums";

// Tabel audit bersifat append-only sehingga hanya menyimpan created_at tanpa updated_at.
export const auditLogs = pgTable(
	"audit_logs",
	{
		id: idColumn(),
		actor: auditActorEnum("actor").notNull(),
		jobId: bigint("job_id", { mode: "number" }).references(() => aiJobs.id, {
			onDelete: "set null",
		}),
		action: auditActionEnum("action").notNull(),
		entityTable: text("entity_table").notNull(),
		entityId: text("entity_id").notNull(),
		beforeJson: jsonb("before_json").$type<Record<string, unknown> | null>(),
		afterJson: jsonb("after_json").$type<Record<string, unknown> | null>(),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(table) => [
		index("audit_logs_entity_created_idx").on(
			table.entityTable,
			table.entityId,
			table.createdAt,
		),
		index("audit_logs_job_id_idx").on(table.jobId),
		index("audit_logs_created_at_idx").on(table.createdAt),
	],
);
