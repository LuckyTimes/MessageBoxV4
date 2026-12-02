ALTER TABLE "messaging"."messages" ADD COLUMN "attachment_binding_proof" jsonb;--> statement-breakpoint
ALTER TABLE "media"."attachments" ADD COLUMN "history_subject_id" uuid;--> statement-breakpoint
ALTER TABLE "media"."attachments" ADD COLUMN "history_generation" bigint;--> statement-breakpoint
ALTER TABLE "media"."attachments" ADD CONSTRAINT "attachments_history_binding_valid" CHECK (("media"."attachments"."history_subject_id" is null and "media"."attachments"."history_generation" is null)
          or ("media"."attachments"."history_subject_id" is not null and "media"."attachments"."history_generation" is not null
            and "media"."attachments"."history_generation" between 0 and 9007199254740991));