-- AlterTable: soft delete support for comments
ALTER TABLE "Comment" ADD COLUMN "deletedAt" TIMESTAMP(3);
