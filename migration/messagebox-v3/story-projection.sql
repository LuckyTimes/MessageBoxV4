-- Private V3 snapshot rows for reconciliation. $1 is the snapshot cutoff (timestamptz).
-- A cleanup path outlives its story. Keep it even when its source UUID cannot be proven.
WITH snapshot AS (
  SELECT $1::timestamptz AS cutoff
), source_stories AS (
  SELECT s.*,
         CASE WHEN jsonb_typeof(s.author_ids) = 'array' THEN
           jsonb_array_length(s.author_ids) BETWEEN 1 AND 16
           AND s.author_ids ? s.author_id
           AND NOT EXISTS (
             SELECT 1 FROM jsonb_array_elements(s.author_ids) a(value)
             WHERE jsonb_typeof(a.value) <> 'string' OR btrim(a.value #>> '{}') = ''
           )
           AND NOT EXISTS (
             SELECT 1 FROM jsonb_array_elements(s.author_ids) a(value)
             GROUP BY a.value HAVING count(*) > 1
           )
         ELSE false END AS aliases_valid
  FROM public.contact_story s
),
stories AS (
  SELECT 'story' AS record_type, s.id::text AS source_key, s.id AS source_story_id,
         s.company_id, s.account_id,
         jsonb_build_object(
           'external_id', s.external_id, 'author_id', s.author_id, 'author_ids', s.author_ids,
           'kind', s.kind, 'text', s.text, 'revoked', s.revoked, 'author_ids_valid', s.aliases_valid,
           'created_at', to_char(s.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
           'published_at', to_char(s.published_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
           'expires_at', to_char(s.expires_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
           'state_at_cutoff', CASE
             WHEN s.revoked THEN 'revoked'
             WHEN snapshot.cutoff IS NULL OR s.kind IS NULL OR s.published_at IS NULL
               OR s.published_at >= s.expires_at OR s.expires_at > s.published_at + interval '24 hours'
               OR NOT s.aliases_valid
               THEN 'unresolved'
             WHEN s.expires_at <= snapshot.cutoff THEN 'expired'
             WHEN s.published_at > snapshot.cutoff THEN 'unresolved'
             ELSE 'active'
           END,
           'media', CASE WHEN m.story_id IS NOT NULL THEN jsonb_build_object(
             'remote_media_id', m.remote_media_id, 'name', m.name, 'size', m.size::text,
             'mime_type', m.mime_type, 'path', m.path, 'status', m.status,
             'attempted_at', to_char(m.attempted_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')
           ) END
         ) AS facts
  FROM source_stories s
  CROSS JOIN snapshot
  LEFT JOIN public.story_media m ON m.story_id = s.id
),
cleanup AS (
  SELECT 'cleanup' AS record_type, g.path AS source_key, s.id AS source_story_id,
         s.company_id, s.account_id,
         jsonb_build_object(
           'created_at', to_char(g.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')
         ) AS facts
  FROM public.story_media_gc g
  LEFT JOIN public.story_media m ON m.path = g.path
  LEFT JOIN public.contact_story s ON s.id = m.story_id
)
SELECT records.*
FROM (SELECT * FROM stories UNION ALL SELECT * FROM cleanup) records
ORDER BY record_type COLLATE "C", source_key COLLATE "C";
