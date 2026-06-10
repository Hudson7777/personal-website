-- CreateEnum
CREATE TYPE "ArticleCategory" AS ENUM ('ai', 'history', 'investment');

-- DropIndex
DROP INDEX "Article_category_idx";

-- DropIndex
DROP INDEX "Article_published_idx";

-- AlterTable
ALTER TABLE "Album" DROP COLUMN "coverImage",
ADD COLUMN     "coverPhotoId" TEXT;

-- AlterTable: convert category String -> enum in place (preserves data;
-- hand-edited from Prisma's generated DROP+ADD which would destroy the column)
ALTER TABLE "Article"
ALTER COLUMN "category" TYPE "ArticleCategory" USING ("category"::"ArticleCategory");

-- CreateIndex
CREATE INDEX "Article_published_createdAt_idx" ON "Article"("published", "createdAt");

-- CreateIndex
CREATE INDEX "Article_category_published_createdAt_idx" ON "Article"("category", "published", "createdAt");

-- AddForeignKey
ALTER TABLE "Album" ADD CONSTRAINT "Album_coverPhotoId_fkey" FOREIGN KEY ("coverPhotoId") REFERENCES "Photo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

