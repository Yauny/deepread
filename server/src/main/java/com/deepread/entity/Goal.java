package com.deepread.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * 目标实体，对应表 goals（行动引擎；≤3 活跃；done 奖励卡）。
 */
@Data
@TableName("goals")
public class Goal {

    @TableId(type = IdType.INPUT)
    private String id;

    /** 目标（结果导向） */
    private String title;

    /** growth / health / career / finance / relationship / other */
    private String category;

    /** 为什么重要（选填，详情页置顶展示） */
    private String reason;

    /** active / paused / done / abandoned */
    private String status;

    /** 奖励卡形态：spend=消费额度 / rest=休息日（创建时选填，done 仪式展示） */
    private String rewardKind;

    /** 消费额度（rewardKind=spend 时，额度自定，系统不拦） */
    private BigDecimal rewardAmount;

    /** 回顾间隔天数 7/14/30 */
    private Integer reviewIntervalDays;

    /** 上次回顾完成时间（惰性派生基准） */
    @TableField("last_reviewed_at")
    private LocalDateTime lastReviewedAt;

    /** 告别语（放弃仪式） */
    @TableField("abandoned_reason")
    private String abandonedReason;

    @TableField("created_at")
    private LocalDateTime createdAt;

    @TableField("updated_at")
    private LocalDateTime updatedAt;

    /** 派生字段：下次回顾到期（不落库） */
    @TableField(exist = false)
    private LocalDateTime reviewDueDate;

    /** 派生字段：到期状态 pending/due/overdue（不落库） */
    @TableField(exist = false)
    private String reviewDueStatus;

    /** 派生字段：步骤完成数（不落库） */
    @TableField(exist = false)
    private Integer doneSteps = 0;

    /** 派生字段：步骤总数（不落库） */
    @TableField(exist = false)
    private Integer totalSteps = 0;
}
