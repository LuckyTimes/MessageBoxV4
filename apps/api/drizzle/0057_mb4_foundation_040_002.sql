ALTER TABLE "messaging"."outgoing_outbox" ADD COLUMN "original_session_reference" text;--> statement-breakpoint
ALTER TABLE "messaging"."outgoing_outbox" ADD COLUMN "original_command_key" text;--> statement-breakpoint
ALTER TABLE "messaging"."outgoing_outbox" ADD CONSTRAINT "outgoing_outbox_origin_key_unique" UNIQUE("tenant_id","actor_user_id","original_command_key");--> statement-breakpoint
ALTER TABLE "messaging"."outgoing_outbox" ADD CONSTRAINT "outgoing_outbox_origin_binding_valid" CHECK ((
          "messaging"."outgoing_outbox"."original_session_reference" is null and "messaging"."outgoing_outbox"."original_command_key" is null
        ) or (
          "messaging"."outgoing_outbox"."original_session_reference" is not null and "messaging"."outgoing_outbox"."original_command_key" is not null
          and length("messaging"."outgoing_outbox"."original_command_key") between 8 and 128
          and jsonb_typeof("messaging"."outgoing_outbox"."original_session_reference"::jsonb) = 'object'
          and ("messaging"."outgoing_outbox"."original_session_reference"::jsonb ->> 'tenantId') is not distinct from "messaging"."outgoing_outbox"."tenant_id"::text
          and ("messaging"."outgoing_outbox"."original_session_reference"::jsonb ->> 'userId') is not distinct from "messaging"."outgoing_outbox"."actor_user_id"::text
          and ("messaging"."outgoing_outbox"."original_session_reference"::jsonb ->> 'purpose') is not distinct from 'original_local_session'
          and ("messaging"."outgoing_outbox"."original_session_reference"::jsonb ->> 'version') is not distinct from '1'
        ));