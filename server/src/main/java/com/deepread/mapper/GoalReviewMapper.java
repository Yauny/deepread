package com.deepread.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.deepread.entity.GoalReview;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.util.List;

/**
 * 目标回顾 Mapper。
 */
@Mapper
public interface GoalReviewMapper extends BaseMapper<GoalReview> {

    /** 目标回顾时间线（倒序） */
    @Select("SELECT * FROM goal_reviews WHERE goal_id = #{goalId} ORDER BY created_at DESC")
    List<GoalReview> listByGoal(@Param("goalId") String goalId);

    /** 回顾次数（惰性派生基准） */
    @Select("SELECT COUNT(*) FROM goal_reviews WHERE goal_id = #{goalId}")
    long countByGoal(@Param("goalId") String goalId);
}
