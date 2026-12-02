ALTER TABLE "messaging"."outgoing_outbox" ADD COLUMN "claim_id" uuid;--> statement-breakpoint
ALTER TABLE "messaging"."outgoing_outbox" ADD COLUMN "claim_attempt_id" uuid;--> statement-breakpoint
ALTER TABLE "messaging"."outgoing_outbox" ADD COLUMN "claim_revision" bigint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "messaging"."outgoing_outbox" ADD COLUMN "claimed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "messaging"."outgoing_outbox" ADD COLUMN "lease_expires_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "messaging"."outgoing_outbox" ADD COLUMN "initiation_count" bigint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "messaging"."outgoing_outbox" ADD COLUMN "last_initiated_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "outgoing_outbox_claim_expiry_idx" ON "messaging"."outgoing_outbox" USING btree ("tenant_id","lease_expires_at");--> statement-breakpoint
ALTER TABLE "messaging"."outgoing_outbox" ADD CONSTRAINT "outgoing_outbox_claim_counters_valid" CHECK (
      "messaging"."outgoing_outbox"."claim_revision" between 0 and 9007199254740991 and
      "messaging"."outgoing_outbox"."initiation_count" between 0 and 9007199254740991);--> statement-breakpoint
ALTER TABLE "messaging"."outgoing_outbox" ADD CONSTRAINT "outgoing_outbox_claim_valid" CHECK (
      ("messaging"."outgoing_outbox"."claim_id" is null and "messaging"."outgoing_outbox"."claim_attempt_id" is null and
        "messaging"."outgoing_outbox"."claimed_at" is null and "messaging"."outgoing_outbox"."lease_expires_at" is null and "messaging"."outgoing_outbox"."claim_revision" = 0) or
      ("messaging"."outgoing_outbox"."claim_id" is not null and "messaging"."outgoing_outbox"."claim_attempt_id" is not null and
        "messaging"."outgoing_outbox"."claimed_at" is not null and "messaging"."outgoing_outbox"."lease_expires_at" > "messaging"."outgoing_outbox"."claimed_at" and
        "messaging"."outgoing_outbox"."lease_expires_at" is not null and "messaging"."outgoing_outbox"."claim_revision" > 0));--> statement-breakpoint
ALTER TABLE "messaging"."outgoing_outbox" ADD CONSTRAINT "outgoing_outbox_initiation_valid" CHECK (
      ("messaging"."outgoing_outbox"."initiation_count" = 0 and "messaging"."outgoing_outbox"."last_initiated_at" is null) or
      ("messaging"."outgoing_outbox"."initiation_count" > 0 and "messaging"."outgoing_outbox"."last_initiated_at" is not null));