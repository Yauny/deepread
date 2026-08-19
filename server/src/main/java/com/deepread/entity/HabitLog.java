package com.deepread.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * 习惯记录实体（一天一行，静默统计，无连胜）。
 */
@Data
@TableName("habit_logs")
public class HabitLog {

    @TableId(type = IdType.INPUT)
    private String id;

    @TableField("habit_id")
    private String habitId;

    /** 记录日期 */
    @TableField("log_date")
    private LocalDate logDate;

    @TableField("created_at")
    private LocalDateTime createdAt;
}
