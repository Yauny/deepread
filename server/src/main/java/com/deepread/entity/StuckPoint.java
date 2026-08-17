package com.deepread.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * 卡住点实体，对应表 stuck_points。
 */
@Data
@TableName("stuck_points")
public class StuckPoint {

    @TableId(type = IdType.INPUT)
    private String id;

    @TableField("book_id")
    private String bookId;

    /** 发生在第几层（教出层=5） */
    private Integer layer;

    private String location;

    private String question;

    private String answer;

    /** open / resolved */
    private String status;

    @TableField("created_at")
    private LocalDateTime createdAt;

    @TableField("resolved_at")
    private LocalDateTime resolvedAt;
}
