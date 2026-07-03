-- DropIndex
DROP INDEX "Thought_published_idx";

-- CreateIndex
CREATE INDEX "Thought_published_createdAt_idx" ON "Thought"("published", "createdAt");
