-- ============================================================
-- 深读（DeepRead）MVP v1.0 —— MySQL 数据库 Schema
-- 对应 docs/database-design.md 与 docs/api-design.md
-- 字符集：utf8mb4（支持 emoji 与中文）；引擎：InnoDB（事务+外键）
-- 执行：mysql -u root -p < db/schema.sql
-- ============================================================

CREATE DATABASE IF NOT EXISTS deepread
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_unicode_ci;

USE deepread;

-- ------------------------------------------------------------
-- 1. 书籍表
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS books (
  id               CHAR(36)     NOT NULL COMMENT 'UUID',
  title            VARCHAR(100) NOT NULL COMMENT '书名',
  author           VARCHAR(50)  NOT NULL DEFAULT '' COMMENT '作者（选填）',
  cover            VARCHAR(255) NOT NULL DEFAULT '' COMMENT '封面路径（/api/covers/xxx.jpg，空=无封面）',
  status           ENUM('pending','deep_reading','mastered','abandoned')
                               NOT NULL DEFAULT 'pending'
                               COMMENT '待开始/深读中/已读透/已放弃',
  current_layer    TINYINT      NOT NULL DEFAULT 1
                               COMMENT '当前层 1-5（5=教出层）',
  abandoned_reason VARCHAR(255) NOT NULL DEFAULT '' COMMENT '放弃原因（选填）',
  created_at       DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间 UTC',
  updated_at       DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
                               ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '最近更新 UTC',
  PRIMARY KEY (id),
  KEY idx_books_status (status),
  KEY idx_books_updated (updated_at)
) ENGINE=InnoDB COMMENT='书籍';

-- ------------------------------------------------------------
-- 2. 层记录表（每本书 5 条：L1-L4 + L5 教出层）
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS layers (
  id           CHAR(36)      NOT NULL COMMENT 'UUID',
  book_id      CHAR(36)      NOT NULL COMMENT '外键→books.id',
  layer        TINYINT       NOT NULL COMMENT '层号 1-5',
  content      TEXT          NULL COMMENT '用户填写内容',
  status       ENUM('not_started','draft','completed')
                              NOT NULL DEFAULT 'not_started'
                              COMMENT '未开始/草稿/已完成',
  completed_at DATETIME(3)   NULL COMMENT '仅 completed 时有值',
  updated_at   DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
                              ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_book_layer (book_id, layer),   -- 每本书每层唯一
  KEY idx_layers_book (book_id),
  CONSTRAINT fk_layers_book FOREIGN KEY (book_id)
    REFERENCES books (id) ON DELETE CASCADE
) ENGINE=InnoDB COMMENT='层记录（五层+教出层）';

-- ------------------------------------------------------------
-- 3. 闪回记录表（仅提交时落库，pending 为服务端派生状态）
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS recalls (
  id         CHAR(36)    NOT NULL COMMENT 'UUID',
  book_id    CHAR(36)    NOT NULL COMMENT '外键→books.id',
  round      TINYINT     NOT NULL COMMENT '第几次闪回 1-3',
  example    TEXT        NOT NULL COMMENT '用户提交内容（第3次=准备讲的三个要点）',
  due_date   DATETIME(3) NOT NULL COMMENT '到期日（创建时由服务端计算）',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '提交时间',
  PRIMARY KEY (id),
  UNIQUE KEY uq_book_round (book_id, round),   -- 每本书每轮唯一
  KEY idx_recalls_book (book_id),
  CONSTRAINT fk_recalls_book FOREIGN KEY (book_id)
    REFERENCES books (id) ON DELETE CASCADE
) ENGINE=InnoDB COMMENT='闪回记录（已提交）';

-- ------------------------------------------------------------
-- 4. 卡住点表
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS stuck_points (
  id          CHAR(36)     NOT NULL COMMENT 'UUID',
  book_id     CHAR(36)     NOT NULL COMMENT '外键→books.id',
  layer       TINYINT      NOT NULL COMMENT '发生在第几层（教出层=5）',
  location    VARCHAR(100) NOT NULL DEFAULT '' COMMENT '第X章/页（选填）',
  question    TEXT         NOT NULL COMMENT '问题描述',
  answer      TEXT         NULL COMMENT '解决时填写（选填）',
  status      ENUM('open','resolved') NOT NULL DEFAULT 'open',
  created_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  resolved_at DATETIME(3)  NULL COMMENT '仅 resolved 时有值',
  PRIMARY KEY (id),
  KEY idx_stuck_book (book_id),
  CONSTRAINT fk_stuck_book FOREIGN KEY (book_id)
    REFERENCES books (id) ON DELETE CASCADE
) ENGINE=InnoDB COMMENT='卡住点';
