---
layout: post
title: Redis SCAN 命令详解与 Java 安全清理示例
date: 2026-01-28 20:00:00 +0800
categories: [tech, backend]
tags: [Redis, Java, Jedis, Spring Data Redis, 缓存]
description: 从一次空批读懂 SCAN 游标，用 Jedis 生成有上限的预览清单，再用 Spring Data Redis 流式遍历键和哈希字段。
toc: true
---

> `SCAN 0 MATCH user:* COUNT 100` 返回一个空数组，能断定库里没有用户键吗？
> 先看返回的游标。游标非零就得继续，游标归零也要先处理最后一批。
> 至于扫出来的键能不能删，还要看谁在写它。

<!-- more -->

<details>
<summary>速览一个不会漏掉末批的循环</summary>

```mermaid
flowchart TD
    A["从游标 0 开始"] --> B["按预算发一次 SCAN"]
    B --> C["处理本批，允许为空或重复"]
    C --> D{"返回游标为 0 吗？"}
    D -->|是| E["本轮完成"]
    D -->|否| F{"还有预算吗？"}
    F -->|有| G["原样传回新游标，限速后继续"]
    G --> B
    F -->|无| H["停止并标记未完成"]
```

`COUNT` 调整单次扫描的工作量。客户端要另外限制扫描次数、候选数和单次写入量。

</details>

## 为什么要把 KEYS 换成 SCAN

在只有几个测试键的库里，`KEYS user:*` 一次就能列出所有匹配项。
换成一个大库，即使只匹配到两个键，服务器通常也得把整个键空间查一遍。
这段时间，其他客户端的命令可能一直在排队。

| 对比项 | [KEYS][keys] | [SCAN][scan] |
|------|------|------|
| 普通单库遍历 | 一条命令完成，O(N) | 固定工作量下单次 O(1)，完整遍历 O(N) |
| 返回值 | 一次返回全部匹配键 | 每次返回下一游标和一批键名 |
| 调节负载 | 发出后无法在中间暂停 | 两次调用之间能处理其他请求，也能主动等待 |

Redis 2.8 引入了 `SCAN`。它把一次长遍历拆成许多短命令，每条命令执行时仍要占用主线程。
把 `COUNT` 调得很大，或让多个任务连续发请求，业务照样可能变慢。

[keys]: https://redis.io/docs/latest/commands/keys/
[scan]: https://redis.io/docs/latest/commands/scan/

## 读懂一轮扫描

```text
SCAN cursor [MATCH pattern] [COUNT count] [TYPE type]
```

下面是同一节点、同一数据库上的模拟回包。为突出空批和重复，省略了客户端提示符。

```text
SCAN 0 MATCH user:* COUNT 100
1) "17"
2) (empty array)

SCAN 17 MATCH user:* COUNT 100
1) "8"
2) 1) "user:1001"
   2) "user:1002"

SCAN 8 MATCH user:* COUNT 100
1) "0"
2) 1) "user:1002"
   2) "user:1050"
```

遇到空数组就退出，会得到零个键。看到游标归零就退出，会漏掉 `user:1050`。
把三批的长度相加是 4，去重后只有 3 个键名。

### 游标和过滤条件各管什么

- `cursor` 从 `0` 开始。服务端用字符串表示无符号 64 位游标。
  原样传回即可，别转成 Java 的 `int`、加一或拿它算进度。
- `MATCH` 使用 glob 模式。`user:*` 匹配任意后缀，包括空串。
  通常先遍历再过滤，匹配越稀疏，越容易收到空批。前缀没有自动建索引。
- `COUNT` 默认是 10，只提示这次做多少工作。返回量可以大于提示值，也可以为零。
  只要传回上次游标，下一次就可以调整 `COUNT`。
- Redis 6.0 起可用 `SCAN 0 MATCH user:* COUNT 100 TYPE string` 筛选字符串键。
  `TYPE` 也在取出候选后过滤，不能据此判断业务归属。

这些行为见 [SCAN 的返回值、COUNT 和 MATCH 说明][scan]。
一次普通 `SCAN` 只遍历目标节点当前库的键。
直连 Redis Open Source Cluster 时，要按[主节点分别扫描][nodes]，各自维护游标。
Redis 8.0 起，Cluster 能对明确限定到单槽的模式做优化。
例如 `{tenant42}:user:*` 能确定槽，`*{tenant42}:user:*` 不能。
具体条件见 [Cluster 规范][cluster]。

[nodes]: https://docs.spring.io/spring-data/redis/reference/redis/cluster.html
[cluster]:
  https://redis.io/docs/latest/operate/oss_and_stack/reference/cluster-spec/

### 并发写入时能保证什么

[完整迭代的保证][scan]只适用于从 `0` 走到返回 `0` 的一整轮。
下表假设节点和过滤条件固定。扫描期间键空间有上界，才能保证遍历会结束。

| 键在这一轮中的状态 | 能推断的结果 |
|------|------|
| 始终存在且始终匹配 | 至少返回一次，可能重复 |
| 自始至终不存在 | 不会返回 |
| 中途新建、过期、删除后重建 | 可能出现，也可能漏掉 |
| 已返回，随后被其他请求修改 | 再次读取时可能已换值或消失 |

**扫描期间写入仍在继续。** 整轮遍历没有快照隔离，返回的键名也不携带值的版本。
假设任务读到 `session:1001`，用户随后重新登录，应用用同名键保存新会话。
这时即使 `EXISTS` 返回 1，按名字删除仍会删掉新会话。对扫描结果去重也无济于事。

## 用 Jedis 预览旧版缓存

假设演示租户已从 `demo:catalog:v1:` 切到 `demo:catalog:v2:`。
旧版缓存可重建，所有旧读写方、延迟任务和回填程序均已退出。
只接受旧前缀加 1 至 12 位十进制数字的键，键名约定为 ASCII 文本。

下面的 `RedisScanExample.java` 用 Java 17 和 `redis.clients:jedis:5.2.0`。
[Jedis][jedis] 的 [SCAN 示例][scan] 用 `getCursor()` 取游标，用 `getResult()` 取键名。
把取批动作单独传给 `collect`，`main` 就能用模拟回包跑完整个循环，无需连接 Redis。

[jedis]: https://github.com/redis/jedis

```java
import java.util.LinkedHashSet;
import java.util.List;
import java.util.function.Function;
import java.util.regex.Pattern;
import redis.clients.jedis.Jedis;
import redis.clients.jedis.params.ScanParams;
import redis.clients.jedis.resps.ScanResult;

public final class RedisScanExample {
    private static final String PREFIX = "demo:catalog:v1:";
    private static final Pattern KEY =
        Pattern.compile(Pattern.quote(PREFIX) + "[0-9]{1,12}");
    private static final int MAX_CALLS = 200, MAX_KEYS = 100, BATCH = 10;

    public static final class Plan {
        public final List<String> keys;
        public final int calls;
        public final long hits;

        private Plan(LinkedHashSet<String> names, int calls, long hits) {
            this.keys = List.copyOf(names);
            this.calls = calls;
            this.hits = hits;
        }
    }

    // 调用方提供已选好库的单节点连接，并负责关闭。
    public static Plan preview(Jedis reader) throws InterruptedException {
        ScanParams params = new ScanParams().match(PREFIX + "*").count(100);
        return collect(cursor -> reader.scan(cursor, params));
    }

    private static Plan collect(Function<String, ScanResult<String>> scan)
            throws InterruptedException {
        String cursor = "0";
        long hits = 0;
        var names = new LinkedHashSet<String>();
        for (int calls = 1; calls <= MAX_CALLS; calls++) {
            Thread.sleep(50); // 空批也限速，同时响应中断
            ScanResult<String> page = scan.apply(cursor);
            for (String key : page.getResult()) {
                hits++;
                if (!KEY.matcher(key).matches()) {
                    throw new IllegalStateException("键名不符合约定");
                }
                if (!names.contains(key) && names.size() == MAX_KEYS) {
                    throw new IllegalStateException("候选过多，停止预览");
                }
                names.add(key);
            }
            cursor = page.getCursor();
            if ("0".equals(cursor)) {
                return new Plan(names, calls, hits);
            }
        }
        throw new IllegalStateException("调用次数耗尽，未完成扫描");
    }

    // 只接受审核过的本轮清单子集。main 和 preview 都不会调用这里。
    public static long unlinkApproved(Jedis writer, Plan plan,
            String confirmedPrefix, List<String> approved)
            throws InterruptedException {
        if (!PREFIX.equals(confirmedPrefix) || approved.isEmpty()
                || approved.size() > MAX_KEYS) {
            throw new IllegalArgumentException("范围或数量不符");
        }
        List<String> keys = List.copyOf(approved);
        if (!plan.keys.containsAll(keys)
                || new LinkedHashSet<>(keys).size() != keys.size()) {
            throw new IllegalArgumentException("清单不符或存在重复键");
        }

        long removed = 0;
        for (int i = 0; i < keys.size(); i += BATCH) {
            int end = Math.min(i + BATCH, keys.size());
            String[] batch = keys.subList(i, end).toArray(String[]::new);
            Thread.sleep(250);
            removed += writer.unlink(batch);
        }
        return removed;
    }

    public static void main(String[] args) throws InterruptedException {
        Plan plan = collect(cursor -> switch (cursor) {
            case "0" -> new ScanResult<>("17", List.of());
            case "17" -> new ScanResult<>("8", List.of(PREFIX + "1001", PREFIX + "1002"));
            case "8" -> new ScanResult<>("0", List.of(PREFIX + "1002", PREFIX + "1050"));
            default -> throw new AssertionError(cursor);
        });
        System.out.printf("calls=%d hits=%d unique=%d%n",
            plan.calls, plan.hits, plan.keys.size());
    }
}
```

离线运行 `main` 会输出 `calls=3 hits=4 unique=3`。
实际接入时，用只读连接调用 `RedisScanExample.preview(reader)`。
拿到 `Plan` 后，核对 `plan.keys` 与预期的租户、版本和数量。不要把键名原样写进公共日志。

### 这段代码限制了哪些操作

| 限制 | 触发后的行为 |
|------|------|
| 每次扫描前等待 50 ms，最多 200 次 | 预算用完仍未归零就抛错，不交付残缺清单 |
| 最多 100 个不同键名 | 遇到第 101 个或任一格式异常的键就停止 |
| 写入前校验前缀和已审名单 | 混入其他键、重复键或空清单，整批拒绝 |
| 每条写命令最多 10 个键，发送前等待 250 ms | 单任务串行最多约 40 个键每秒，最后不足 10 个也处理 |

这些数字是演示预算。去重集合有上限，单个 `SCAN` 回包的大小仍由服务器决定。
多个进程各自休眠会叠加流量。设好连接和读取超时，限制任务并发和总时长。
不要把删除方法放进无条件触发的定时任务。

只有在旧前缀持续停写、人工核对过具体键名后，才考虑单独调用 `unlinkApproved`。
先确认读写连接指向同一环境、同一主节点和同一个库，用独立写账号限制可删的前缀。
传入审核时记录的完整前缀和获批键名。代码只能校验名字，无法核实环境和停写状态。

如果中途抛异常或收到中断，先前成功的批次不会回滚。写超时时，最后一批可能已执行。
停止派发，重新只读核对剩余键，再决定是否需要新一轮审批。不能确认停写时，只做预览。
若业务能提供不会复用的版本标识，可以另行设计针对活跃键的清理逻辑。
例如用[原子脚本][lua]在服务端比较预期版本并仅在相等时删除。

[lua]: https://redis.io/docs/latest/develop/programmability/eval-intro/

## 在 Spring Data Redis 中逐条读取

抽查时不需要保留清单。`StringRedisTemplate.scan` 返回可关闭的 `Cursor`。
驱动负责接续游标。在外层循环里反复调用 `scan(options)` 会一再从头开始。
用 `try` 管理资源，即使回调失败或抽查提前结束也能关闭游标。

`SpringScanExample.java` 使用 Java 17。
依赖为 `org.springframework.data:spring-data-redis:3.5.1`。
传入应用已配置好的 `StringRedisTemplate`，键名、哈希字段和值均按字符串序列化。

| Spring Data Redis 3.5 接口 | 回调每次拿到的内容 |
|------|------|
| [RedisOperations.scan](https://docs.spring.io/spring-data/redis/reference/3.5/api/java/org/springframework/data/redis/core/RedisOperations.html) | 一个匹配的用户键名 |
| [HashOperations.scan](https://docs.spring.io/spring-data/redis/reference/3.5/api/java/org/springframework/data/redis/core/HashOperations.html) | 指定哈希中一对匹配的字段和值 |

```java
import java.util.Map;
import java.util.function.Consumer;
import org.springframework.data.redis.core.Cursor;
import org.springframework.data.redis.core.HashOperations;
import org.springframework.data.redis.core.ScanOptions;
import org.springframework.data.redis.core.StringRedisTemplate;

public final class SpringScanExample {
    public static int sampleKeys(StringRedisTemplate redis, Consumer<String> visit) {
        ScanOptions options = ScanOptions.scanOptions()
            .match("user:*").count(100).build();
        return sample(redis.scan(options), visit);
    }

    public static int sampleFields(StringRedisTemplate redis,
            Consumer<Map.Entry<String, String>> visit) {
        HashOperations<String, String, String> hash = redis.opsForHash();
        ScanOptions options = ScanOptions.scanOptions()
            .match("pref:*").count(100).build();
        return sample(hash.scan("user:1001", options), visit);
    }

    private static <T> int sample(Cursor<T> cursor, Consumer<T> visit) {
        try (cursor) {
            int count = 0;
            while (count < 20 && cursor.hasNext()) {
                visit.accept(cursor.next());
                count++;
            }
            return count;
        }
    }
}
```

例如 `user:1001` 是一个哈希，包含 `pref:lang`、`pref:theme` 和 `email`。
假设本轮无重复，`sampleFields` 会把前两项交给回调并返回 2。
这里的 20 只限制回调次数。匹配稀疏时，`hasNext()` 可能跨过多个空批。
需要逐条命令限速时，可以用上一节显式传游标的方式。

| 命令 | 遍历对象 | 匹配目标 |
|------|------|------|
| [SCAN][scan] | 当前库的键名 | 键名 |
| [HSCAN](https://redis.io/docs/latest/commands/hscan/) | 指定哈希的字段和值 | 字段名 |
| [SSCAN](https://redis.io/docs/latest/commands/sscan/) | 指定集合的成员 | 成员 |
| [ZSCAN](https://redis.io/docs/latest/commands/zscan/) | 指定有序集合的成员和分数 | 成员 |

紧凑编码的小集合可能一次返回全部元素。需要限制下游批次时，仍要在客户端拆批。

## 清理前的五个常见问题

| 现场问题 | 判断和做法 |
|------|------|
| `session:*` 都是过期会话吗？ | 前缀只说明命名方式。按会话生命周期设置过期时间，别按前缀清空。 |
| `TTL` 很大就说明缓存很旧吗？ | [TTL][ttl] 是剩余秒数。Redis 2.8 起，`-1` 表示无过期时间，`-2` 表示键已不存在。判断年龄要看写入时间或业务版本。 |
| 为什么扫描次数比估计的多？ | 普通 `MATCH` 仍要走过不匹配的键。需要频繁查询一个子集时，可由写入方维护集合索引，再用 `SSCAN` 遍历。 |
| 该用 `DEL` 还是 `UNLINK`？ | [DEL][del] 默认同步释放，大集合可能耗时。Redis 4.0 起可用 [UNLINK][unlink] 先摘除键，让高成本释放在后台进行。两者都要限制单批大小。 |
| 返回值比提交的键数少，是否要重试？ | 两条命令都会忽略不存在的键。先核对过期和其他写入，按实际返回值计数，不按差额盲目补删。 |

[ttl]: https://redis.io/docs/latest/commands/ttl/
[del]: https://redis.io/docs/latest/commands/del/
[unlink]: https://redis.io/docs/latest/commands/unlink/

`DEL` 的行为还受 [lazyfree-lazy-user-del 配置][conf] 影响。
以 Redis 7.2 的 [freeObjAsync 实现][lazy] 为例，释放成本低的对象可以在当前线程直接处理。
`UNLINK` 的返回值表示摘除的键数，进程内存未必立刻下降。

[conf]: https://github.com/redis/redis/blob/7.2/redis.conf
[lazy]: https://github.com/redis/redis/blob/7.2/src/lazyfree.c

如果任务跨多个主节点，或预览清单放不进内存，先估算耗时和内存收益。
具体步骤见[Redis SCAN 生产环境排障与旧缓存清理实战][next]。

[next]: /2026/01/29/tech/backend/2026-01-29-redis-scan-production-practices/

---

## 更新记录

| 版本 | 日期 | 说明 |
|------|------|------|
| v1.0 | 2026-01-28 | 初始版本，创建 Redis SCAN 命令详解 |
| v2.0 | 2026-12-21 | 修正游标和 TTL 语义，重写 Jedis 预览、分批清理和 Spring 抽查示例 |
