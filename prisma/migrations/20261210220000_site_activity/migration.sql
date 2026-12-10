CREATE TABLE "SiteActivity" (
  id BIGSERIAL PRIMARY KEY,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  action TEXT NOT NULL,
  audience TEXT NOT NULL,
  campaign TEXT NOT NULL,
  "userId" TEXT
);
CREATE INDEX ON "SiteActivity" ("userId", id DESC);
CREATE INDEX ON "SiteActivity" ("createdAt");
