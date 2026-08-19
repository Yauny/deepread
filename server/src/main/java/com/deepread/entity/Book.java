package com.deepread.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * 书籍实体，对应表 books。
 * 契约见 docs/database-design.md §2.1。
 */
@Data
@TableName("books")
public class Book {

    @TableId(type = IdType.INPUT)
    private String id;

    private String title;

    private String author;

    /** 封面路径（/api/covers/xxx.jpg，空=无封面） */
    private String cover;

    /** pending / deep_reading / mastered / abandoned */
    private String status;

    /** light=浅读（只记触动）/ deep=深耕（五层完整） */
    private String mode;

    /** 当前层 1-5（5=教出层） */
    private Integer currentLayer;

    @TableField("created_at")
    private LocalDateTime createdAt;

    @TableField("updated_at")
    private LocalDateTime updatedAt;

    @TableField("abandoned_reason")
    private String abandonedReason;

    /** 派生字段：是否有已动笔层（模式锁定判断，不落库） */
    @TableField(exist = false)
    private Boolean modeLocked = false;

    /** 派生字段：闪回逾期天数（不落库） */
    @TableField(exist = false)
    private Integer overdueDays = 0;

    /** 派生字段：是否读透（不落库） */
    @TableField(exist = false)
    private Boolean mastered = false;
}
