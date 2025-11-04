-- AddColumn
ALTER TABLE "moricho_storyboard" ADD COLUMN "character_description" TEXT;

-- 迁移现有数据：将 detailCharacterActions 的数据复制到 character_description
UPDATE "moricho_storyboard" 
SET "character_description" = "detailCharacterActions" 
WHERE "detailCharacterActions" IS NOT NULL;

-- 注释：detailCharacterActions 字段已废弃，但保留以便回滚
-- 未来版本可以考虑删除该字段

