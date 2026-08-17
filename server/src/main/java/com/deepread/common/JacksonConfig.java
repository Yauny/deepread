package com.deepread.common;

import com.fasterxml.jackson.datatype.jsr310.deser.LocalDateTimeDeserializer;
import com.fasterxml.jackson.datatype.jsr310.ser.LocalDateTimeSerializer;
import org.springframework.boot.autoconfigure.jackson.Jackson2ObjectMapperBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;

/**
 * Jackson 配置：LocalDateTime 统一按 UTC ISO-8601 字符串（毫秒）序列化/反序列化，
 * 与前端契约（docs/api-design.md：时间格式 ISO 8601 UTC）保持一致。
 */
@Configuration
public class JacksonConfig {

    private static final DateTimeFormatter UTC_FORMAT =
            DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'").withZone(ZoneOffset.UTC);

    @Bean
    public Jackson2ObjectMapperBuilderCustomizer utcCustomizer() {
        return builder -> builder
                .serializers(new LocalDateTimeSerializer(UTC_FORMAT))
                .deserializers(new LocalDateTimeDeserializer(UTC_FORMAT));
    }
}
