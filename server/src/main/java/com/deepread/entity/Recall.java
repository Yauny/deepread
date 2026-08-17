package com.deepread.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * 闪回记录实体，对应表 recalls（仅提交时落库，pending 为派生状态）。
 */
@Data
@TableName("recalls")
public class Recall {

    @TableId(type = IdType.INPUT)
    private String id;

    @TableField("book_id")
    private String bookId;

    /** 第几次闪回 1-3 */
    private Integer round;

    private String example;

    @TableField("due_date")
    private LocalDateTime dueDate;

    @TableField("created_at")
    private LocalDateTime createdAt;

    /** 派生字段：状态（completed / due / overdue），不落库 */
    @TableField(exist = false)
    private String status;

    /** 派生字段：逾期天数，不落库 */
    @TableField(exist = false)
    private Integer overdueDays = 0;
}
