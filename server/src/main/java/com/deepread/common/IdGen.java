package com.deepread.common;

import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.UUID;

/**
 * 通用工具：UUID 生成、时间格式化。
 */
@Component
public class IdGen {

    /** 生成 UUID（服务端主键） */
    public String uuid() {
        return UUID.randomUUID().toString();
    }

    /** LocalDateTime → API ISO 字符串（UTC），null 安全 */
    public static String toIso(LocalDateTime dt) {
        if (dt == null) return null;
        return dt.atOffset(ZoneOffset.UTC).toInstant().toString();
    }
}
