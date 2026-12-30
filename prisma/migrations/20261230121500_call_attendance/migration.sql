CREATE TABLE "CallAttendance" (
  id TEXT PRIMARY KEY,
  "roomId" TEXT NOT NULL REFERENCES "VideoCallRoom"(id) ON DELETE CASCADE,
  "sessionId" TEXT NOT NULL,
  "connectionId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  role TEXT NOT NULL,
  event TEXT NOT NULL CHECK (event IN ('join','leave','finish')),
  at TIMESTAMPTZ NOT NULL
);
CREATE INDEX "CallAttendance_roomId_sessionId_at_idx" ON "CallAttendance"("roomId","sessionId",at);
CREATE INDEX "CallAttendance_userId_idx" ON "CallAttendance"("userId");
