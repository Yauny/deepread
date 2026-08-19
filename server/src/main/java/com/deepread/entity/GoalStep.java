package com.deepread.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * 目标步骤实体（3~5 步，todo/doing/done，允许回退）。
 */
@Data
@TableName("goal_steps")
public class GoalStep {

    @TableId(type = IdType.INPUT)
    private String id;

    @TableField("goal_id")
    private String goalId;

    /** 步骤序号（从 1 起） */
    private Integer seq;

    private String content;

    /** todo / doing / done */
    private String status;

    @TableField("updated_at")
    private LocalDateTime updatedAt;
}
