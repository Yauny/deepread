package com.deepread.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * 目标回顾实体（三问：进展/卡住/下一步最小动作；提交后只读）。
 */
@Data
@TableName("goal_reviews")
public class GoalReview {

    @TableId(type = IdType.INPUT)
    private String id;

    @TableField("goal_id")
    private String goalId;

    /** 进展如何？ */
    private String progress;

    /** 卡在哪？（非空=卡住标记，三连卡点醒依据） */
    private String blocked;

    /** 下一步最小动作是什么？ */
    private String nextAction;

    @TableField("created_at")
    private LocalDateTime createdAt;
}
