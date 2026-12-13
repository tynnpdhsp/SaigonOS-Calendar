-- SPDX-License-Identifier: Apache-2.0
CREATE TABLE places (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    owner text NOT NULL DEFAULT core.uid(),
    name text NOT NULL CONSTRAINT place_name CHECK (name = btrim(name) AND length(name) BETWEEN 1 AND 120 AND name !~ '[[:cntrl:]]'),
    address text CONSTRAINT place_address CHECK (address = btrim(address) AND length(address) BETWEEN 1 AND 300 AND address !~ '[[:cntrl:]]'),
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX place_names ON places (owner, lower(name));

ALTER TABLE places ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_places ON places
    USING (owner = (SELECT core.uid()))
    WITH CHECK (owner = (SELECT core.uid()));

GRANT SELECT, DELETE ON places TO calendar_user;
GRANT INSERT (name, address), UPDATE (name, address) ON places TO calendar_user;
