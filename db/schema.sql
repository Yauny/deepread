-- ============================================================
-- 扎根（Zhagen）MVP —— MySQL 数据库 Schema（v2，兼容深读 v1 数据源）
-- 依据：PRD-Zhagen-v1.md（v2.0 定稿规格）§6 数据模型
-- 约定：UUID 主键 / UTC 时间 / 从属 CASCADE / 关联 SET NULL
-- 字符集：utf8mb4；引擎：InnoDB（事务+外键）
-- 执行：mysql -u root -p < db/schema.sql
-- ============================================================

CREATE DATABASE IF NOT EXISTS deepread
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_unicode_ci;

USE deepread;

-- ------------------------------------------------------------
-- 1. 书籍表（v2：新增 mode 浅读/深耕）
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS books (
  id               CHAR(36)     NOT NULL COMMENT 'UUID',
  title            VARCHAR(100) NOT NULL COMMENT '书名',
  author           VARCHAR(50)  NOT NULL DEFAULT '' COMMENT '作者（选填）',
  cover            VARCHAR(255) NOT NULL DEFAULT '' COMMENT '封面路径（/api/covers/xxx.jpg，空=无封面）',
  status           ENUM('pending','deep_reading','mastered','abandoned')
                               NOT NULL DEFAULT 'pending'
                               COMMENT '待开始/深读中/已读透/已放弃',
  mode             ENUM('light','deep') NOT NULL DEFAULT 'light'
                               COMMENT '浅读/深耕；动笔后锁定（派生判断）',
  current_layer    TINYINT      NOT NULL DEFAULT 1
                               COMMENT '当前层 1-5（5=教出层）',
  abandoned_reason VARCHAR(255) NOT NULL DEFAULT '' COMMENT '告别语（放弃仪式，语义=带走的收获）',
  created_at       DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间 UTC',
  updated_at       DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
                               ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '最近更新 UTC',
  PRIMARY KEY (id),
  KEY idx_books_status (status),
  KEY idx_books_updated (updated_at)
) ENGINE=InnoDB COMMENT='书籍';

-- ------------------------------------------------------------
-- 2. 层记录表（每本书 5 条：L1-L4 + L5 教出层）
--    v2：层内容可空（浅读模式 L2-L4 填空式），新增触动（感触位）列
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS layers (
  id           CHAR(36)      NOT NULL COMMENT 'UUID',
  book_id      CHAR(36)      NOT NULL COMMENT '外键→books.id',
  layer        TINYINT       NOT NULL COMMENT '层号 1-5',
  content      TEXT          NULL COMMENT '用户填写内容',
  touched      TEXT          NULL COMMENT '感触位（浅读专属，选填）：这一层有感触的地方',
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
-- 4. 卡住点表（v2：status 增加 graduated 毕业通道，与笔记共用）
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS stuck_points (
  id          CHAR(36)     NOT NULL COMMENT 'UUID',
  book_id     CHAR(36)     NOT NULL COMMENT '外键→books.id',
  layer       TINYINT      NOT NULL COMMENT '发生在第几层（教出层=5）',
  location    VARCHAR(100) NOT NULL DEFAULT '' COMMENT '第X章/页（选填）',
  question    TEXT         NOT NULL COMMENT '问题描述',
  answer      TEXT         NULL COMMENT '解决时填写（选填）',
  status      ENUM('open','resolved','graduated') NOT NULL DEFAULT 'open'
                          COMMENT 'open/已解决/毕业（想通了或放下了）',
  graduated_kind ENUM('figured','let_go') NULL COMMENT '毕业方式：想通了/不重要了',
  created_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  resolved_at DATETIME(3)  NULL COMMENT '仅 resolved/graduated 时有值',
  PRIMARY KEY (id),
  KEY idx_stuck_book (book_id),
  CONSTRAINT fk_stuck_book FOREIGN KEY (book_id)
    REFERENCES books (id) ON DELETE CASCADE
) ENGINE=InnoDB COMMENT='卡住点';

-- ------------------------------------------------------------
-- 5. 目标表（行动引擎；≤3 活跃；奖励卡）
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS goals (
  id            CHAR(36)     NOT NULL COMMENT 'UUID',
  title         VARCHAR(100) NOT NULL COMMENT '目标（结果导向）',
  category      ENUM('growth','health','career','finance','relationship','other')
                              NOT NULL DEFAULT 'growth' COMMENT '分类（finance=财务目标）',
  reason        VARCHAR(255) NOT NULL DEFAULT '' COMMENT '为什么重要（选填，详情页置顶展示）',
  status        ENUM('active','paused','done','abandoned')
                              NOT NULL DEFAULT 'active' COMMENT '状态',
  reward_kind   ENUM('spend','rest') NULL COMMENT '奖励卡形态：消费额度/休息日（创建时选填）',
  reward_amount DECIMAL(10,2) NULL COMMENT '消费额度（reward_kind=spend 时，自定）',
  review_interval_days TINYINT NOT NULL DEFAULT 7 COMMENT '回顾间隔 7/14/30',
  last_reviewed_at DATETIME(3) NULL COMMENT '上次回顾完成时间（惰性派生基准）',
  abandoned_reason VARCHAR(255) NOT NULL DEFAULT '' COMMENT '告别语（放弃仪式）',
  created_at    DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at    DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
                              ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_goals_status (status),
  KEY idx_goals_updated (updated_at)
) ENGINE=InnoDB COMMENT='目标';

-- ------------------------------------------------------------
-- 6. 目标步骤表（3~5 步，todo/doing/done，允许回退）
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS goal_steps (
  id         CHAR(36)     NOT NULL COMMENT 'UUID',
  goal_id    CHAR(36)     NOT NULL COMMENT '外键→goals.id',
  seq        TINYINT      NOT NULL COMMENT '步骤序号（从 1 起）',
  content    VARCHAR(200) NOT NULL COMMENT '步骤内容',
  status     ENUM('todo','doing','done') NOT NULL DEFAULT 'todo',
  updated_at DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
                           ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_goal_seq (goal_id, seq),
  CONSTRAINT fk_steps_goal FOREIGN KEY (goal_id)
    REFERENCES goals (id) ON DELETE CASCADE
) ENGINE=InnoDB COMMENT='目标步骤';

-- ------------------------------------------------------------
-- 7. 目标回顾表（三问：进展/卡住/下一步最小动作；提交后只读）
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS goal_reviews (
  id            CHAR(36)    NOT NULL COMMENT 'UUID',
  goal_id       CHAR(36)    NOT NULL COMMENT '外键→goals.id',
  progress      TEXT        NOT NULL COMMENT '进展如何？',
  blocked       TEXT        NULL COMMENT '卡在哪？（非空=卡住标记，三连卡点醒依据）',
  next_action   TEXT        NOT NULL COMMENT '下一步最小动作是什么？',
  created_at    DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_reviews_goal (goal_id),
  CONSTRAINT fk_reviews_goal FOREIGN KEY (goal_id)
    REFERENCES goals (id) ON DELETE CASCADE
) ENGINE=InnoDB COMMENT='目标回顾';

-- ------------------------------------------------------------
-- 8. 反思表（日期归档制：date 唯一；提交后只读；无补记概念）
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS reflections (
  id            CHAR(36)     NOT NULL COMMENT 'UUID',
  ref_date      DATE         NOT NULL COMMENT '反思日期（任意日期可写，默认今天）',
  mood          TINYINT      NULL COMMENT '心情 1-5（5 档）',
  highlight     TEXT         NULL COMMENT '今天最值得记的一件事',
  tomorrow_small TEXT        NULL COMMENT '明天的一件小事（次日早晨回显）',
  harvest       TEXT         NULL COMMENT '收获（完整模式）',
  stuck         TEXT         NULL COMMENT '卡住（完整模式，可一键转闪念笔记）',
  linked_book_id CHAR(36)    NULL COMMENT '关联书（选填，SET NULL）',
  linked_goal_id CHAR(36)    NULL COMMENT '关联目标（选填，SET NULL）',
  created_at    DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_reflections_date (ref_date),
  KEY idx_reflections_created (created_at),
  CONSTRAINT fk_reflections_book FOREIGN KEY (linked_book_id)
    REFERENCES books (id) ON DELETE SET NULL,
  CONSTRAINT fk_reflections_goal FOREIGN KEY (linked_goal_id)
    REFERENCES goals (id) ON DELETE SET NULL
) ENGINE=InnoDB COMMENT='每日反思';

-- ------------------------------------------------------------
-- 9. 闪念笔记表（问题池成员；沉睡为展示层派生；毕业落库）
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS notes (
  id            CHAR(36)     NOT NULL COMMENT 'UUID',
  content       TEXT         NOT NULL COMMENT '内容',
  kind          ENUM('capture','question') NOT NULL DEFAULT 'capture',
  status        ENUM('open','graduated') NOT NULL DEFAULT 'open'
                          COMMENT '处理状态（沉睡=展示层派生，不落库）',
  graduated_kind ENUM('figured','let_go') NULL COMMENT '毕业方式：想通了/不重要了',
  graduated_at  DATETIME(3)  NULL COMMENT '毕业时间',
  linked_book_id CHAR(36)    NULL COMMENT '关联书（选填，SET NULL）',
  linked_goal_id CHAR(36)    NULL COMMENT '关联目标（选填，SET NULL）',
  created_at    DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at    DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
                              ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_notes_kind (kind),
  KEY idx_notes_created (created_at),
  CONSTRAINT fk_notes_book FOREIGN KEY (linked_book_id)
    REFERENCES books (id) ON DELETE SET NULL,
  CONSTRAINT fk_notes_goal FOREIGN KEY (linked_goal_id)
    REFERENCES goals (id) ON DELETE SET NULL
) ENGINE=InnoDB COMMENT='闪念笔记（问题池）';

-- ------------------------------------------------------------
-- 10. 周/月回顾表（模板六问 + 数据摘要；提交后只读）
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS reviews (
  id          CHAR(36)     NOT NULL COMMENT 'UUID',
  type        ENUM('weekly','monthly') NOT NULL COMMENT '周/月回顾',
  answers     JSON         NOT NULL COMMENT '模板答案数组（六问，与模板顺序对应）',
  summary     JSON         NULL COMMENT '沉淀回望卡数据（月回顾自动聚合，0 不显示）',
  created_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_reviews_type (type)
) ENGINE=InnoDB COMMENT='周/月回顾';

-- ------------------------------------------------------------
-- 11. 习惯表（≤3 个；分级温柔暂停：paused_count 落库）
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS habits (
  id                CHAR(36)      NOT NULL COMMENT 'UUID',
  name              VARCHAR(50)   NOT NULL COMMENT '习惯名',
  frequency         ENUM('daily','weekly') NOT NULL DEFAULT 'daily',
  weekly_target     TINYINT       NULL COMMENT 'weekly 时 1-7 次',
  status            ENUM('active','paused','archived') NOT NULL DEFAULT 'active',
  paused_count      TINYINT       NOT NULL DEFAULT 0 COMMENT '暂停次数（分级温柔判断依据；历史无法派生）',
  last_pause_reason VARCHAR(100)  NOT NULL DEFAULT '' COMMENT '最近一次暂停原因（选填）',
  created_at        DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at        DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
                                  ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_habits_status (status)
) ENGINE=InnoDB COMMENT='习惯';

-- ------------------------------------------------------------
-- 12. 习惯记录表（一天一行，静默统计，无连胜）
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS habit_logs (
  id         CHAR(36)   NOT NULL COMMENT 'UUID',
  habit_id   CHAR(36)   NOT NULL COMMENT '外键→habits.id',
  log_date   DATE       NOT NULL COMMENT '记录日期',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_habit_date (habit_id, log_date),
  CONSTRAINT fk_logs_habit FOREIGN KEY (habit_id)
    REFERENCES habits (id) ON DELETE CASCADE
) ENGINE=InnoDB COMMENT='习惯记录';
