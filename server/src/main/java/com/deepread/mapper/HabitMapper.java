package com.deepread.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.deepread.entity.Habit;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.util.List;

/**
 * 习惯 Mapper。
 */
@Mapper
public interface HabitMapper extends BaseMapper<Habit> {

    /** 活跃习惯数（≤3 上限判断，含 paused） */
    @Select("SELECT COUNT(*) FROM habits WHERE status IN ('active','paused')")
    long countActive();

    /** 全部习惯（active 优先，按更新时间倒序） */
    @Select("SELECT * FROM habits ORDER BY FIELD(status,'active','paused','archived'), updated_at DESC")
    List<Habit> listAll();

    /** 待办习惯（今天未记录） */
    @Select("""
            SELECT * FROM habits h
            WHERE h.status = 'active'
              AND NOT EXISTS (
                SELECT 1 FROM habit_logs l
                WHERE l.habit_id = h.id AND l.log_date = #{date}
              )
            ORDER BY h.updated_at DESC
            """)
    List<Habit> listActiveToday(@Param("date") java.time.LocalDate date);
}
