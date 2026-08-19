package com.deepread.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * 周/月回顾实体（模板六问 + 沉淀回望卡数据；提交后只读）。
 */
@Data
@TableName("reviews")
public class Review {

    @TableId(type = IdType.INPUT)
    private String id;

    /** weekly / monthly */
    private String type;

    /** 模板答案数组（六问，与模板顺序对应） */
    private String answers;

    /** 沉淀回望卡数据（月回顾自动聚合，0 不显示） */
    private String summary;

    @TableField("created_at")
    private LocalDateTime createdAt;
}
