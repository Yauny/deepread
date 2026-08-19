package com.deepread.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * 习惯实体（≤3 个；分级温柔暂停：paused_count 落库）。
 */
@Data
@TableName("habits")
public class Habit {

    @TableId(type = IdType.INPUT)
    private String id;

    private String name;

    /** daily / weekly */
    private String frequency;

    /** weekly 时 1-7 次 */
    private Integer weeklyTarget;

    /** active / paused / archived */
    private String status;

    /** 暂停次数（分级温柔判断依据；≥3 次触发点醒话术） */
    @TableField("paused_count")
    private Integer pausedCount = 0;

    /** 最近一次暂停原因（选填） */
    @TableField("last_pause_reason")
    private String lastPauseReason = "";

    @TableField("created_at")
    private LocalDateTime createdAt;

    @TableField("updated_at")
    private LocalDateTime updatedAt;

    /** 派生字段：本周完成次数（不落库） */
    @TableField(exist = false)
    private Integer weekDone = 0;
}
