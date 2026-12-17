# Sơ đồ Use Case SecureVault

Sơ đồ thể hiện các chức năng chính theo vai trò hiện có trong ứng dụng. Quản trị viên kế thừa các quyền use case của người dùng thông thường; quyền quản trị không cho phép vượt ACL để tải hoặc giải mã tệp của người khác.

```mermaid
flowchart LR
    guest["Khách"]
    user["Người dùng<br/>(gửi / nhận tệp)"]
    admin["Quản trị viên"]

    subgraph system["SecureVault"]
        direction TB

        subgraph account["Tài khoản"]
            register(["Đăng ký"])
            login(["Đăng nhập"])
            logout(["Đăng xuất"])
            profile(["Cập nhật hồ sơ / mật khẩu"])
        end

        subgraph keys["Quản lý khóa"]
            createKey(["Tạo cặp khóa RSA"])
            unlockKey(["Mở khóa bí mật bằng PIN"])
            recovery(["Khôi phục quyền mở khóa"])
            rotate(["Xoay vòng / quản lý phiên bản khóa"])
        end

        subgraph files["Bảo vệ và quản lý tệp"]
            verifyRecipient(["Backend tra cứu username<br/>và khóa đang hoạt động"])
            encryptUpload(["Mã hóa và tải tệp lên"])
            browse(["Tìm kiếm / xem danh sách tệp"])
            package(["Tải gói .svault"])
            decrypt(["Giải mã và khôi phục tệp tại máy"])
            share(["Chia sẻ tệp"])
            revoke(["Thu hồi quyền / xóa tệp"])
            activity(["Xem lịch sử hoạt động của tệp"])
        end

        subgraph insights["Theo dõi và đánh giá"]
            dashboard(["Xem tổng quan / thống kê"])
            ownAudit(["Xem nhật ký hoạt động của mình"])
            lab(["Chạy kịch bản kiểm thử bảo mật"])
            benchmark(["Chạy / xem benchmark"])
            systemAudit(["Xem nhật ký toàn hệ thống"])
        end

        help(["Xem hướng dẫn"])
    end

    guest --> register
    guest --> login

    user --> login
    user --> logout
    user --> profile
    user --> createKey
    user --> unlockKey
    user --> recovery
    user --> rotate
    user --> encryptUpload
    user --> browse
    user --> package
    user --> decrypt
    user --> share
    user --> revoke
    user --> activity
    user --> dashboard
    user --> ownAudit
    user --> lab
    user --> help

    admin -- "kế thừa use case người dùng" --> user
    admin --> benchmark
    admin --> systemAudit

    encryptUpload -. "<<include>>" .-> verifyRecipient
    share -. "<<include>>" .-> verifyRecipient
    decrypt -. "<<include>>" .-> unlockKey
    share -. "<<include>>" .-> unlockKey

    classDef actor fill:#fff,stroke:#334155,stroke-width:2px,color:#0f172a;
    class guest,user,admin actor;
```

## Luồng chính

1. Người dùng đăng ký/đăng nhập, tạo khóa RSA và đặt PIN để bảo vệ khóa bí mật.
2. Khi gửi, người dùng nhập username; backend tra cứu tài khoản và khóa đang hoạt động. Trình duyệt mã hóa tệp trước khi tải bản mã lên máy chủ.
3. Người nhận tải gói hoặc giải mã tại thiết bị sau khi mở đúng khóa bằng PIN.
4. Chia sẻ lại dùng username để backend tra cứu người nhận; client bọc lại khóa phiên. Chủ sở hữu có thể thu hồi quyền truy cập hoặc xóa tệp.
5. Người dùng xem hoạt động và thống kê của mình; quản trị viên xem audit toàn hệ thống và quản lý benchmark, nhưng không có quyền giải mã thay người dùng.

**Giới hạn tin cậy:** tra cứu username xác nhận tài khoản và khóa đang hoạt động theo dữ liệu backend; không xác minh khóa qua kênh độc lập. Người dùng tin cậy backend phân phối đúng khóa.
