package com.deepread.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.deepread.entity.Goal;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.util.List;

/**
 * 目标 Mapper。
 */
@Mapper
public interface GoalMapper extends BaseMapper<Goal> {

    /** 活跃目标数量（≤3 上限判断） */
    @Select("SELECT COUNT(*) FROM goals WHERE status IN ('active','paused')")
    long countActive();

    /** 已完成目标数量（月回顾沉淀回望卡） */
    @Select("SELECT COUNT(*) FROM goals WHERE status = 'done'")
    long countDoneGoals();

    /** 最近 3 次回顾是否连续卡住（非空 blocked） */
    @Select("""
            SELECT COUNT(*) FROM (
              SELECT blocked FROM goal_reviews
              WHERE goal_id = #{goalId}
              ORDER BY created_at DESC
              LIMIT 3
            ) t WHERE t.blocked IS NOT NULL AND t.blocked != ''
            """)
    long countRecentBlocked(@Param("goalId") String goalId);

    /** 首次回顾时间（三连卡 21 天判定用） */
    @Select("SELECT MIN(created_at) FROM goal_reviews WHERE goal_id = #{goalId}")
    java.time.LocalDateTime firstReviewAt(@Param("goalId") String goalId);

    /** 最近一次回顾时间（惰性派生基准；无记录返回 null） */
    @Select("SELECT MAX(created_at) FROM goal_reviews WHERE goal_id = #{goalId}")
    java.time.LocalDateTime lastReviewAt(@Param("goalId") String goalId);

    /** 全部活跃目标（含 paused，按更新时间倒序） */
    @Select("SELECT * FROM goals WHERE status IN ('active','paused') ORDER BY updated_at DESC")
    List<Goal> listActive();
}
