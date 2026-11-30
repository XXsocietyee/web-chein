# 后端契约参考（只读）

这些文件是从后端主仓库 `chengyin` 复制出来的**只读参考**，用来让你在不接触后端环境的情况下，准确写出前端联调代码。

⚠️ **不要修改、不要提交回任何仓库。** 它们的真源在：

```
chengyin
  github: git@github.com:liboyang42-cpu/chengyin.git
  codeup: git@codeup.aliyun.com:6a1cf1a96bb471afdf23d855/chengyin.git
本机 checkout: feature/freeze-complete-game @ b836525d9 (2026-10-12)
```

⚠️ 本机 checkout 不是 master，且工作区有 60 个未提交改动。**上线前必须与 master/生产核对。**

---

## 文件对应关系

| 文件 | 你关心什么 |
|---|---|
| `admin-controller/ApiLoginController.java` | 登录/注册/短信/找回密码/用户信息/注销的**全部**路径与参数形态；`getOpenID()` 在 284 行，是"PC 登不进去"的根因 |
| `admin-controller/ApiRegistrationController.java` | 报价 `/quote`、建单 `/create`、支付 `/pay`、`/pay/app`、订单 `/list`；单独同意闸 `hasCurrentSignupDataSharingConsent()` 在 301 行 |
| `admin-controller/ApiComplianceController.java` | `/api/compliance/consents` 的**完整字段与场景白名单**（27–100 行） |
| `admin-controller/ApiAgreementController.java` | `/api/agreement/get`、`/versions`、`/consent`；只支持 `privacy` / `user_agreement`（78–80 行） |
| `admin-controller/ApiTemplateController.java` | `/api/template/list` 参数（454 行起）、`/info`（542 行起）、`/homeData` |
| `admin-controller/ApiAccountDeregistrationController.java` | 注销四步：`/precheck` `/apply` `/cancel` `/status` |
| `admin-controller/ApiActivityController.java` | `/api/activity/list` 参数（158 行起）；生产实测 total = 0 |
| `dto-vo/RegistrationRequest.java` | 建单/报价的**全部字段**，含 `requestId` 幂等键、`quoteSign`、`payChannel`（93 行注释） |
| `dto-vo/LoginResponseVO.java` | 登录返回的会员字段：`id/userType/avatar/nickname/role` |
| `system-service/WechatPayServiceImpl.java` | 现有支付方式：JSAPI（86 行区域）、APP（372 行）、商家转账；**没有 NATIVE** |
| `system-service/RegistrationCheckoutServiceImpl.java` | 132 行注释：「appChannel=true 走 trade_type=APP，否则走小程序 JSAPI」—— 新增 NATIVE 就改这里 |
| `system-service/RefundPolicy.java` | **退款规则的权威定义**，`/help.html` 必须照抄 |
| `config/ResourcesConfig.java` | CORS：31 行读 `security.cors.allowed-origins`，78 行 `setAllowCredentials(false)` |
| `config/application.yml` | token 配置（104–115 行）。文件里只有 `${ENV}` 占位符，无明文密钥 |

---

## 三条最容易踩的坑

1. **参数形态分两套**
   登录 / 模板 / 订单列表 = `application/x-www-form-urlencoded`
   报价 / 建单 / 同意 = `application/json`
   混用直接 400。

2. **`/api/userInfo` 的 `appUser` 在顶层**，不在 `data` 里。

3. **未知路径和需登录路径都返回 401**
   我实测过：`/api/zzz/not-exist` 与 `/api/register/web` 返回一模一样的 `401 登录状态已失效`。
   ⇒ 不能用 401/404 判断某个新接口是否已上线，只能问后端或读代码。

---

## 生产实测记录

完整原始输出在 `../05-现状证据/线上实测记录.txt`，关键几条：

```
POST /api/login/phone          → 200 {"msg":"手机号格式不正确"}        ← 可用
POST /api/register             → 200 {"msg":"参数有误"}                ← 存在，但强制 wxcode
POST /api/agreement/versions   → 200 {"data":{}}                      ← 线上未发布任何协议
POST /api/template/list        → 200 total=73（无价格字段）
POST /api/activity/list        → 200 total=0                          ← 没有可售商品
POST /api/* Origin=chein.ink   → 403 Invalid CORS request             ← CORS 未放行
```
