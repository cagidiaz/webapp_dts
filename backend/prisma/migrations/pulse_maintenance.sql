BEGIN;
CREATE SCHEMA IF NOT EXISTS pulse_internal;
REVOKE ALL ON SCHEMA pulse_internal FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS pulse_internal.maintenance (
  environment text PRIMARY KEY,
  enabled boolean NOT NULL,
  changed_at timestamptz NOT NULL DEFAULT now(),
  changed_by uuid NOT NULL
);
REVOKE ALL ON TABLE pulse_internal.maintenance FROM PUBLIC, anon, authenticated;
COMMIT;
