/*
  Warnings:

  - A unique constraint covering the columns `[kelasId,periode]` on the table `Transaksi` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE `Transaksi` ADD COLUMN `periode` VARCHAR(191) NULL;

-- CreateIndex
CREATE UNIQUE INDEX `Transaksi_kelasId_periode_key` ON `Transaksi`(`kelasId`, `periode`);
