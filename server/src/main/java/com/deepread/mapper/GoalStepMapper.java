package com.deepread.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.deepread.entity.GoalStep;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.util.List;

/**
 * 目标步骤 Mapper。
 */
@Mapper
public interface GoalStepMapper extends BaseMapper<GoalStep> {

    /** 目标步骤（按 seq 升序） */
    @Select("SELECT * FROM goal_steps WHERE goal_id = #{goalId} ORDER BY seq ASC")
    List<GoalStep> listByGoal(@Param("goalId") String goalId);

    /** 步骤完成数 */
    @Select("SELECT COUNT(*) FROM goal_steps WHERE goal_id = #{goalId} AND status = 'done'")
    long countDone(@Param("goalId") String goalId);

    /** 步骤总数 */
    @Select("SELECT COUNT(*) FROM goal_steps WHERE goal_id = #{goalId}")
    long countByGoal(@Param("goalId") String goalId);

    /** 单步骤查询（seq） */
    @Select("SELECT * FROM goal_steps WHERE goal_id = #{goalId} AND seq = #{seq}")
    GoalStep findByGoalAndSeq(@Param("goalId") String goalId, @Param("seq") int seq);
}
