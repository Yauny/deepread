package com.deepread.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * 闪念笔记实体（问题池成员；沉睡为展示层派生；毕业落库）。
 */
@Data
@TableName("notes")
public class Note {

    @TableId(type = IdType.INPUT)
    private String id;

    private String content;

    /** capture / question */
    private String kind;

    /** open / graduated（沉睡=展示层派生，不落库） */
    private String status;

    /** 毕业方式：figured=想通了 / let_go=不重要了 */
    @TableField("graduated_kind")
    private String graduatedKind;

    @TableField("graduated_at")
    private LocalDateTime graduatedAt;

    @TableField("linked_book_id")
    private String linkedBookId;

    @TableField("linked_goal_id")
    private String linkedGoalId;

    @TableField("created_at")
    private LocalDateTime createdAt;

    @TableField("updated_at")
    private LocalDateTime updatedAt;

    /** 派生字段：是否沉睡（open 且 3 天未动，不落库） */
    @TableField(exist = false)
    private Boolean dormant = false;
}
