# 特权服务的版本对齐

## 问题

应用有两半必须版本一致：

- **客户端**：`clash_verge_service_ipc` crate，编译进 `clash-verge.exe`（`src-tauri/Cargo.toml`）。
- **服务端**：`clash-verge-service{,-install,-uninstall}.exe`，由 `scripts/check.mjs`（本地）和
  `scripts/prebuild.mjs`（CI）下载进 `src-tauri/resources/`，随安装包分发。

两者通过命名管道上的 HTTP（kode_bridge `/magic` 协议）通信，握手会校验协议版本。

原先这两半各走各的版本线：客户端是 Cargo.toml 里的语义化版本约束，服务端固定取
`releases/latest`。只要 service-ipc 仓库发了新版而本仓库没同步升级 crate，CI 打出的包就是
**客户端旧 + 服务端新**的组合。

后果不只是"服务用不了"，而是一个提权弹窗风暴：

```
[Service] 服务需要重装，执行重装流程      ← uninstall.exe(UAC) + install.exe(UAC)
[Service] 服务已运行且版本匹配，直接使用   ← is_reinstall_service_needed() 只比对版本号，通过了
[Service] 启动核心失败: service protocol version does not match   ← 但握手校验的是协议版本
[Core] service start attempt 1/5 failed → 再来一轮 …
```

`core/service.rs` 的重装动作散布在多个重试循环里（启动等待、`SERVICE_START_RETRIES`、
sidecar→service 交接监视器），每一轮都重新提权，非管理员启动一次能弹出十几个 UAC 窗口
（且因为这些 exe 没有代码签名，显示为"未知发布者"）。

## 现在的约束

**`Cargo.lock` 是唯一事实来源。**

1. `src-tauri/Cargo.toml` 用精确 tag 锁定 crate：`tag = "v2.7.7"`。
2. 两个下载脚本从 `Cargo.lock` 里读出 `clash_verge_service_ipc` 的版本，去
   `releases/download/v<version>/` 取同版本的归档，不再使用 `releases/latest`。
3. 下载后在 `src-tauri/resources/.service-version` 写入版本戳。脚本只在版本戳与锁定版本一致时
   才复用磁盘上已有的二进制——否则重新下载。（在此之前的逻辑是"文件存在就跳过"，所以升级
   crate 后本地会一直沿用旧二进制。）

## 升级服务版本的正确姿势

改 `src-tauri/Cargo.toml` 的 `tag` 和 `version`，然后：

```shell
cargo update -p clash_verge_service_ipc
pnpm run check          # 版本戳不匹配，会自动重新下载对应版本的服务二进制
```

不要只改其中一半。改完务必确认 `Cargo.lock` 里的版本与
`src-tauri/resources/.service-version` 一致。

从 v2.3.3 升级到 v2.7.7 时，后端已同步迁移到 `OwnerCredentials` 和 `ProtocolInfo`，
并采用服务独立管理的内核副本。更新服务时要同时验证安装、内核交接、TUN 和服务不可用时的回退。

## 运行时的兜底

后台 `refresh()` 只确认服务是否就绪。安装、卸载、重装和修复走显式操作，
由 `core/runstate` 串行管理。Windows 重新安装由安装器一次接管已有服务及内核，
避免在后台重试中反复触发 UAC。服务不可用且应用未提权时，后端会拒绝开启 TUN。
