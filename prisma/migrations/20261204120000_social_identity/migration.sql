CREATE TABLE "SocialIdentity" (
  "provider" TEXT NOT NULL,
  "subject" TEXT NOT NULL,
  "studentId" TEXT REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "teacherId" TEXT REFERENCES "Teacher"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  PRIMARY KEY ("provider", "subject"),
  CHECK (num_nonnulls("studentId", "teacherId") = 1)
);
CREATE INDEX "SocialIdentity_studentId_idx" ON "SocialIdentity"("studentId");
CREATE INDEX "SocialIdentity_teacherId_idx" ON "SocialIdentity"("teacherId");
