package com.deepread;

import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * 深读（DeepRead）后端服务入口。
 * Spring Boot 3 + MyBatis-Plus + MySQL。
 */
@SpringBootApplication
@MapperScan("com.deepread.mapper")
public class DeepreadApplication {

    public static void main(String[] args) {
        SpringApplication.run(DeepreadApplication.class, args);
    }
}
