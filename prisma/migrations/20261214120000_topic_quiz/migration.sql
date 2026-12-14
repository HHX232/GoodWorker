CREATE TABLE "TopicQuiz" (
  "id" TEXT PRIMARY KEY,
  "ownerId" TEXT,
  "ownerRole" "Role",
  "guestHash" TEXT,
  "topic" TEXT NOT NULL,
  "level" TEXT NOT NULL,
  "count" INTEGER NOT NULL,
  "language" TEXT NOT NULL,
  "stage" TEXT NOT NULL DEFAULT 'plan',
  "subject" TEXT,
  "questions" JSONB,
  "saveState" TEXT NOT NULL DEFAULT 'pending',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "TopicQuiz_ownership" CHECK (("guestHash" IS NOT NULL AND "ownerId" IS NULL AND "ownerRole" IS NULL)
    OR ("guestHash" IS NULL AND "ownerId" IS NOT NULL AND "ownerRole" IS NOT NULL))
);
CREATE INDEX "TopicQuiz_createdAt_idx" ON "TopicQuiz"("createdAt");
