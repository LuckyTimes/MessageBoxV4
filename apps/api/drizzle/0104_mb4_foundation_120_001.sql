ALTER TABLE "messaging"."outgoing_outbox" DROP CONSTRAINT "outgoing_outbox_origin_binding_valid";--> statement-breakpoint
ALTER TABLE "messaging"."outgoing_outbox" ADD CONSTRAINT "outgoing_outbox_origin_binding_valid" CHECK ((
          "messaging"."outgoing_outbox"."original_session_reference" is null and "messaging"."outgoing_outbox"."original_command_key" is null
        ) or (
          "messaging"."outgoing_outbox"."original_session_reference" is not null and "messaging"."outgoing_outbox"."original_command_key" is not null
          and octet_length("messaging"."outgoing_outbox"."original_command_key") between 8 and 128
          and jsonb_typeof("messaging"."outgoing_outbox"."original_session_reference"::jsonb) = 'object'
          and ("messaging"."outgoing_outbox"."original_session_reference"::jsonb ->> 'tenantId') is not distinct from "messaging"."outgoing_outbox"."tenant_id"::text
          and ("messaging"."outgoing_outbox"."original_session_reference"::jsonb ->> 'userId') is not distinct from "messaging"."outgoing_outbox"."actor_user_id"::text
          and coalesce(("messaging"."outgoing_outbox"."original_session_reference"::jsonb ->> 'purpose') in (
            'original_local_session', 'original_cabinet_session', 'original_dialog_session'
          ), false)
          and (("messaging"."outgoing_outbox"."original_session_reference"::jsonb ->> 'purpose') <> 'original_dialog_session'
            or ("messaging"."outgoing_outbox"."original_session_reference"::jsonb ->> 'subjectId') is not distinct from "messaging"."outgoing_outbox"."subject_id"::text)
          and ("messaging"."outgoing_outbox"."original_session_reference"::jsonb ->> 'version') is not distinct from '1'
        ));