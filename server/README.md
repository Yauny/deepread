# 深读后端（deepread-server）

Spring Boot 3 + MyBatis-Plus + MySQL 的 RESTful API 服务。API 契约见 `../docs/api-design.md`。

## 环境要求

- **JDK 17+**（本机已装 Temurin 17.0.20，位于 `C:\Program Files\Eclipse Adoptium\jdk-17.0.20.8-hotspot`，JAVA_HOME 已配置）
- **Maven 3.9+**（本机已装，位于 `C:\Tools\apache-maven-3.9.9`）
- **MySQL 8.x**（需安装，见下方指引）

## 快速开始

```bash
# 1. 初始化数据库（执行 db/schema.sql，幂等）
#    可用 mysql 客户端执行，或用任意 MySQL GUI 导入 ../db/schema.sql

# 2. 配置环境变量（application.yml 读取 ${DB_xxx}，可设为系统环境变量）
set DB_HOST=127.0.0.1
set DB_PORT=3306
set DB_USER=root
set DB_PASSWORD=你的密码
set DB_NAME=deepread

# 3. 编译 + 运行
mvn spring-boot:run        # 开发模式，端口 3000
# 或打包运行
mvn package -DskipTests
java -jar target/deepread-server-1.0.0.jar
```

验证：`curl http://localhost:3000/api/health` → `{"ok":true,...}`

> 环境变量亦可写入 `server/.env.example`（改名 `.env` 后需要额外加载器，MVP 直接用系统环境变量最简单）。

## MySQL 安装指引（Windows）

> 本机当前未安装 MySQL。任选其一：

**方式 A：官方安装包（推荐）**
1. 下载 MySQL Community Server 8.x：https://dev.mysql.com/downloads/mysql/
2. 安装时选择 "Developer Default"，记录 root 密码；
3. 确认服务 "MySQL80" 正在运行；
4. root 密码填入环境变量 `DB_PASSWORD`。

**方式 B：winget**
```powershell
winget install Oracle.MySQL
```

**方式 C：Docker（若可用）**
```bash
docker run -d --name deepread-mysql -p 3306:3306 \
  -e MYSQL_ROOT_PASSWORD=your_password -e MYSQL_DATABASE=deepread mysql:8
```

## 常用命令

| 命令 | 说明 |
|------|------|
| `mvn compile` | 编译 |
| `mvn test` | 单元测试（7 用例：闪回推导纯函数，无需 MySQL） |
| `mvn spring-boot:run` | 开发运行（:3000） |
| `mvn package` | 打包可执行 jar |

## 目录结构

```
server/
├── pom.xml                 Spring Boot 3.3.5 + MyBatis-Plus 3.5.7
├── src/main/java/com/deepread/
│   ├── DeepreadApplication.java   启动入口（@MapperScan）
│   ├── common/            ApiException / GlobalExceptionHandler / JacksonConfig(UTC) / IdGen
│   ├── controller/        BookController / RecallController / StuckPointController / MiscController
│   ├── dto/               BookDetail / Dashboard / ApiResponse
│   ├── entity/            Book / Layer / Recall / StuckPoint（对应四张表）
│   ├── mapper/            四个 BaseMapper（注解 SQL：统计/聚合）
│   └── service/           BookService / LayerService / RecallService /
│                          StuckPointService / DashboardService / ExportService
├── src/main/resources/application.yml   数据源/MyBatis/Jackson 配置
└── src/test/              RecallServiceTest（闪回推导纯函数 7 用例）
```

## 架构要点

- **业务规则只在 service 层**：3 本上限、层解锁/只读定格、闪回 3/7/15 天惰性派生、读透判定、看板三级优先级；
- **闪回惰性派生**：pending 不落库，`RecallService.nextDue` 静态纯函数由已提交记录推导（可单测）；
- **UTC 时间**：Jackson 全局配置 LocalDateTime → `yyyy-MM-dd'T'HH:mm:ss.SSS'Z'`（UTC），与前端契约一致；
- **统一错误体**：`ApiException`（code/status）→ `GlobalExceptionHandler` → `{ error: { code, message } }`；
- **主键**：服务端 UUID（IdType.INPUT），不依赖自增。

## 已知边界（MVP）

- 无认证/多用户（单用户本地部署）；
- 数据库连接失败返回 500（health 仍可用以区分服务与数据库问题）。
