# ArchFlow Supabase 配置

前端只使用可公开的 `VITE_SUPABASE_URL` 与 `VITE_SUPABASE_PUBLISHABLE_KEY`。数据库表和私有存储桶通过 RLS 限制为当前登录用户。

Vercel 的 Production、Preview、Development 环境都必须配置：

```text
VITE_SUPABASE_URL
VITE_SUPABASE_PUBLISHABLE_KEY
VITE_INTERNAL_ACCOUNT_EMAIL
```

这三项属于浏览器公开配置，不是服务端密钥。`src/lib/supabase.js` 为面试演示保留同项目的公开兜底值，防止部署变量漏配导致跨设备登录入口失效；正式轮换 Supabase 项目或 publishable key 时，需要同时更新部署变量和兜底值。

`generate` Edge Function 已内置当前演示使用的百炼 Base URL、`qwen3.7-plus` 与第三方生图 Base URL、`gpt-image-2.5-flare`。必须配置以下两个服务端 Key：

```text
ARCHFLOW_LLM_API_KEY
ARCHFLOW_IMAGE_1_API_KEY

# 以下参数只在替换内置服务时需要覆盖
ARCHFLOW_LLM_BASE_URL
ARCHFLOW_LLM_MODEL
ARCHFLOW_IMAGE_1_LABEL
ARCHFLOW_IMAGE_1_BASE_URL
ARCHFLOW_IMAGE_1_MODEL
ARCHFLOW_IMAGE_1_PROTOCOL
ARCHFLOW_IMAGE_1_SIZE=4K

# 第二个及后续生图服务（N 可继续使用 3、4……）
ARCHFLOW_IMAGE_2_LABEL
ARCHFLOW_IMAGE_2_BASE_URL
ARCHFLOW_IMAGE_2_MODEL
ARCHFLOW_IMAGE_2_API_KEY
ARCHFLOW_IMAGE_2_API_KEY_SECRET
ARCHFLOW_IMAGE_2_PROTOCOL=gemini
ARCHFLOW_IMAGE_2_RESPONSE_MODE=url
ARCHFLOW_IMAGE_2_SIZE=4K
```

第三路已预注册为 `GPT Image 2`、模型 `gpt-image-2`、OpenAI 兼容协议和 `4K` 档位。供应商信息到位后只需安全配置以下 Secrets，无需把 Key 写入源码：

```text
ARCHFLOW_IMAGE_3_LABEL=GPT Image 2
ARCHFLOW_IMAGE_3_BASE_URL=<供应商 Base URL>
ARCHFLOW_IMAGE_3_MODEL=gpt-image-2
ARCHFLOW_IMAGE_3_API_KEY=<供应商 API Key>
ARCHFLOW_IMAGE_3_PROTOCOL=openai
ARCHFLOW_IMAGE_3_RESPONSE_MODE=url
ARCHFLOW_IMAGE_3_SIZE=4K
ARCHFLOW_IMAGE_3_QUALITY=high
```

配置完成前，第三路会保留在内部账号模型列表并显示“配置不完整”，不会被选中或影响前两路。第三路复用现有 4K 后台任务、图片内容验真、私有 Storage 持久化和签名 URL 预览链路；生产验收必须在网页选择模型 3，实际点击“生成专业结果”，并确认横向对比区能加载生成图。

当前第二路 NewAPI 配置为 `https://img.yunfei.best`、模型 `gemini-nano-banana-3`、协议 `gemini`。`git2图gemini` 是存放 API Key 的 Secret 名称，不是模型名；可以直接使用 `ARCHFLOW_IMAGE_2_API_KEY`，也可以设置 `ARCHFLOW_IMAGE_2_API_KEY_SECRET=git2图gemini`，让槽位引用现有的自定义 Secret。第二路使用 `ARCHFLOW_IMAGE_2_RESPONSE_MODE=url`，让服务商返回临时图片 URL，避免 4K base64 图片挤占 Edge Function 的响应内存。Edge Function 会自动发现所有 `ARCHFLOW_IMAGE_N_*` 槽位，后续新增 API 不需要再修改代码。

第二路会在模型列表发现配置 ID 已失效、且只剩一个明确的生图模型时自动采用该模型；能力检测与实际生成共用这条发现逻辑。若列表中有多个候选，系统保留原配置并列出可用模型，不会擅自改用可能不同价格或能力的模型。更换为不同 API 协议的供应商时，还需同步更新 `ARCHFLOW_IMAGE_2_BASE_URL`、`ARCHFLOW_IMAGE_2_PROTOCOL` 和对应 Key Secret；模型名本身不能可靠判断供应商协议。

`url` 模式会先创建 `image_generation_tasks` 后台任务并立即响应，实际 4K 调用通过 `EdgeRuntime.waitUntil` 继续执行，前端每 2 秒查询任务状态。每个 Edge worker 最多运行 135 秒；供应商明确返回 429/5xx 时，后续尝试通过带服务端 HMAC 签名的认证 Edge 调用续跑，让重试获得新的 worker 时间窗口。客户端/本地超时属于结果不确定状态，不会自动重发。任务总时限为 420 秒。这样浏览器请求不会一直占用同步连接；任务表只允许服务端角色访问，不保存输入图或 API Key，完成后只短期记录服务商图片 URL与任务状态。

`ARCHFLOW_IMAGE_*_PROTOCOL` 可设为 `openai`、`gemini` 或 `auto`，必须与该服务商为具体模型开放的端点一致；不能只根据“NewAPI”这个网关类型推断协议。`ARCHFLOW_IMAGE_*_RESPONSE_MODE` 可设为 `inline` 或 `url`，只有服务商明确支持 URL 响应时才使用 `url`。`ARCHFLOW_IMAGE_*_SIZE` 是没有传入本次输出图幅时的默认值；前端可按次传入 64–4096 像素自定义宽高，或读取参考图比例并将最长边换算为 3840 像素。连接检测结果会随能力接口下发；检测失败的已配置槽位仍会显示，避免把“连接异常”误表现为“没有安装”。

第一路旧的 `ARCHFLOW_IMAGE_1_MODEL=gpt-image-2` 和供应商未开放的 `gpt-image2.5` 覆盖值会自动迁移为当前内置的 `gpt-image-2.5-flare`；其他自定义模型 ID 保持原值。生产环境也应在可行时将该非密钥配置直接改为新 ID，避免依赖兼容逻辑。

这些 Key 只能放在 Supabase Secrets 中，不能使用 `VITE_` 前缀，也不能提交到 Git。
