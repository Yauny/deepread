package com.deepread.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * 层记录实体，对应表 layers（每本书 5 条：L1-L4 + L5 教出层）。
 */
@Data
@TableName("layers")
public class Layer {

    @TableId(type = IdType.INPUT)
    private String id;

    @TableField("book_id")
    private String bookId;

    /** 层号 1-5 */
    private Integer layer;

    private String content;

    /** 感触位（浅读专属，选填）：这一层有感触的地方 */
    private String touched;

    /** not_started / draft / completed */
    private String status;

    @TableField("completed_at")
    private LocalDateTime completedAt;

    @TableField("updated_at")
    private LocalDateTime updatedAt;

    /** 派生字段：该层当前是否可写（不落库） */
    @TableField(exist = false)
    private Boolean unlockable = false;

    /** 派生字段：是否只读（completed）（不落库） */
    @TableField(exist = false)
    private Boolean readonly = false;
}
