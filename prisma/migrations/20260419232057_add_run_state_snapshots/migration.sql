-- CreateTable
CREATE TABLE "run_state_snapshots" (
    "id" TEXT NOT NULL,
    "runId" TEXT NOT NULL,
    "stepNumber" INTEGER,
    "url" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "visibleText" JSONB NOT NULL,
    "actions" JSONB NOT NULL,
    "extractedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "run_state_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "run_state_snapshots_runId_extractedAt_idx" ON "run_state_snapshots"("runId", "extractedAt");

-- CreateIndex
CREATE INDEX "run_state_snapshots_runId_stepNumber_idx" ON "run_state_snapshots"("runId", "stepNumber");

-- AddForeignKey
ALTER TABLE "run_state_snapshots" ADD CONSTRAINT "run_state_snapshots_runId_fkey" FOREIGN KEY ("runId") REFERENCES "runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
