-- CreateTable
CREATE TABLE `Kelas` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `kodeKelas` VARCHAR(191) NOT NULL,
    `angkatan` INTEGER NOT NULL,
    `kelas` VARCHAR(191) NOT NULL,

    UNIQUE INDEX `Kelas_kodeKelas_key`(`kodeKelas`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
