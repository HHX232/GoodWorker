-- «Сегодня»: дневная цель чтения ученика по книге. Нет строки — действует цель по умолчанию.
CREATE TABLE IF NOT EXISTS "TodayReadingGoal" (
    "fileId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "pagesPerDay" INTEGER NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TodayReadingGoal_pkey" PRIMARY KEY ("fileId","studentId")
);
