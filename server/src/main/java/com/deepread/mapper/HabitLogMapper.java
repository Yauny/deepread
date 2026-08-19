package com.deepread.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.deepread.entity.HabitLog;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.time.LocalDate;

/**
 * 习惯记录 Mapper。
 */
@Mapper
public interface HabitLogMapper extends BaseMapper<HabitLog> {

    /** 某习惯本周完成次数（周一为周起点） */
    @Select("SELECT COUNT(*) FROM habit_logs WHERE habit_id = #{habitId} AND log_date >= #{from}")
    long countWeek(@Param("habitId") String habitId, @Param("from") LocalDate from);

    /** 今天是否已记录 */
    @Select("SELECT COUNT(*) FROM habit_logs WHERE habit_id = #{habitId} AND log_date = #{date}")
    long countOn(@Param("habitId") String habitId, @Param("date") LocalDate date);

    /** 某习惯自某日起打卡总数（月回顾沉淀回望卡） */
    @Select("SELECT COUNT(*) FROM habit_logs WHERE habit_id = #{habitId} AND log_date >= #{from}")
    long countSince(@Param("habitId") String habitId, @Param("from") LocalDate from);
}
