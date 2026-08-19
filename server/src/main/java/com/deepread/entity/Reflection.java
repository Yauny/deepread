package com.deepread.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * 每日反思实体（日期归档制：date 唯一；提交后只读；无补记概念）。
 */
@Data
@TableName("reflections")
public class Reflection {

    @TableId(type = IdType.INPUT)
    private String id;

    /** 反思日期（任意日期可写，默认今天） */
    @TableField("ref_date")
    private LocalDate refDate;

    /** 心情 1-5（5 档） */
    private Integer mood;

    /** 今天最值得记的一件事 */
    private String highlight;

    /** 明天的一件小事（次日早晨回显，仅一次，未完成不追问） */
    @TableField("tomorrow_small")
    private String tomorrowSmall;

    /** 收获（完整模式） */
    private String harvest;

    /** 卡住（完整模式，可一键转闪念笔记） */
    private String stuck;

    @TableField("linked_book_id")
    private String linkedBookId;

    @TableField("linked_goal_id")
    private String linkedGoalId;

    @TableField("created_at")
    private LocalDateTime createdAt;
}
