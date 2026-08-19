package com.deepread.service;

import com.deepread.mapper.BookMapper;
import com.deepread.mapper.GoalMapper;
import com.deepread.mapper.NoteMapper;
import com.deepread.mapper.ReflectionMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

/**
 * 系统状态（onboarding 判定等）。
 * 首日三步引导只在"无任何内容"时出现；已有数据（含导入）直接进入今日页。
 */
@Service
@RequiredArgsConstructor
public class SystemService {

    private final BookMapper bookMapper;
    private final NoteMapper noteMapper;
    private final ReflectionMapper reflectionMapper;
    private final GoalMapper goalMapper;

    /** 是否仍处于空库状态（onboarding 引导条件） */
    public boolean onboardingNeeded() {
        return bookMapper.selectCount(null) == 0
                && noteMapper.selectCount(null) == 0
                && reflectionMapper.selectCount(null) == 0
                && goalMapper.selectCount(null) == 0;
    }
}
