import { sql } from "drizzle-orm";
import {
	bigint,
	index,
	jsonb,
	pgTable,
	text,
	timestamp,
} from "drizzle-orm/pg-core";
import type { ProposedVoiceAction } from "../../types/db-json";
import { classes } from "./classes";
import { idColumn, timestamps } from "./common";
import { voiceIntentEnum, voiceInteractionStatusEnum } from "./enums";

export const voiceInteractions = pgTable(
	"voice_interactions",
	{
		id: idColumn(),
		classId: bigint("class_id", { mode: "number" }).references(
			() => classes.id,
			{ onDelete: "set null" },
		),
		audioPath: text("audio_path"),
		transcriptText: text("transcript_text"),
		intent: voiceIntentEnum("intent"),
		assistantReply: text("assistant_reply"),
		proposedActionsJson: jsonb("proposed_actions_json").$type<
			ProposedVoiceAction[] | null
		>(),
		status: voiceInteractionStatusEnum("status").default("pending").notNull(),
		confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
		...timestamps,
	},
	(table) => [
		index("voice_interactions_class_id_idx").on(table.classId),
		index("voice_interactions_status_created_idx").on(
			table.status,
			table.createdAt,
		),
		index("voice_interactions_awaiting_confirm_idx")
			.on(table.createdAt)
			.where(sql`${table.status} = 'awaiting_confirm'`),
	],
);
