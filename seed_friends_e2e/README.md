# Seed User Test E2E — Tính năng Kết bạn (Friends)

Script riêng, **ngoài dự án** (không phải seeder của GameServer). Chỉ tạo tài khoản login
trong DB dev — mọi dữ liệu friend (invite code, request, friendship, mail thưởng) đều do
API tự tạo khi bạn thao tác trên app.

## Cách chạy

Yêu cầu: .NET SDK 10 (đã có trên máy).

```powershell
cd e:\LingThu\lt-tool\seed_friends_e2e
dotnet run seed.cs
```

Chạy lại bao nhiêu lần cũng được (idempotent — upsert theo email + provider).

## User đã seed (3 tài khoản)

| Email | Tên hiển thị | Subject (ProviderUserId) |
|---|---|---|
| `expotester@gmail.com` | Expo Tester | `expo` |
| `friend2@gmail.com` | Friend Two | `friend2` |
| `friend3@gmail.com` | Friend Three | `friend3` |

## Cơ chế login (Development)

Client (Expo Go, không có native Google module) gửi mock token dạng:

```
mock-{email}-{fullname}-{subject}
```

Server chạy `Development` nhận token bắt đầu bằng `mock-` và tạo/trả về user theo:
- `email` = phần tử thứ 2
- `fullname` = phần tử thứ 3 (`_` → dấu cách)
- `subject` = phần tử thứ 4 → khớp `ProviderUserId` bảng `auth_user_providers`

User seed phải khớp đúng bộ 3 này để đăng nhập được.

## Cách test E2E

### Bước 0 — Đổi mock token (bắt buộc, 2 lần)

Mặc định client chỉ login được `expotester@gmail.com` (token hardcode trong
`LingThu_GameClient\src\features\auth\components\GoogleButton.tsx`).

Muốn login user thứ 2/3, sửa dòng mock token trong file đó:

```ts
const mockToken = 'mock-expotester@gmail.com-Expo_Tester-expo-subject-123456';
```

→ đổi thành `mock-friend2@gmail.com-Friend_Two-friend2` (hoặc `...friend3...`),
rồi restart app. Nhớ đổi lại về user 1 khi test xong.

### Bước 1 — Login user 1

1. Chạy GameServer (`dotnet run` trong `SourceCode\LingThu.GameServer.Api`) + client.
2. Bấm "Đăng nhập với Google" → login thành công user **Expo Tester**.
3. Chọn khóa học "Học tiếng Anh..." → chọn pet (Chó/Mèo/Trâu nước) → vào Main Home.

### Bước 2 — Tạo bạn bè từ user 1

1. Nút chat "Bạn bè" (RightFeatureMenu) → mở màn hình Friends.
2. Tab **Bạn bè**: thấy invite code 8 ký tự của user 1 (code này tự sinh khi mở màn hình).
3. Bấm icon copy → copy code.

### Bước 3 — Login user 2 và gửi lời mời

1. Đổi mock token → `friend2` (xem Bước 0), restart app.
2. Login → chọn course → chọn pet → vào Main Home.
3. Mở màn hình Friends → bấm icon **+** (thêm bạn) → dán code của user 1 → Gửi.
4. Chuyển tab **Lời mời**: thấy request đang chờ ở mục "Đã gửi" (outgoing).

### Bước 4 — User 1 chấp nhận

1. Đổi mock token lại → `expo`, restart app, login user 1.
2. Mở Friends → tab **Lời mời** → thấy request "Friend Two" mục "Đã nhận" (incoming).
3. Bấm **Chấp nhận**.

### Bước 5 — Kiểm tra thưởng (cả 2 user)

Cả **user 1** và **user 2** đều nhận **1 thư "Quà kết bạn"** kèm **5× hp_small**
(đọc qua Mailbox — invalidate sau accept). Thư chỉ phát **1 lần duy nhất cho mỗi cặp**.

### Bước 6 — Test không thưởng lần 2

1. User 1 (hoặc 2): xóa bạn (icon xóa cạnh tên trong danh sách).
2. Gửi lại lời mời → chấp nhận lại.
3. Kiểm tra mail: **KHÔNG có** thư "Quà kết bạn" thứ 2 (chỉ còn thư cũ).

### Bước 7 (tùy chọn) — Kiểm tra lỗi

- Nhập invite code không tồn tại (vd `AAAA1111`) → báo "Mã mời không tồn tại".
- Gửi lời mời cho chính mình → báo lỗi.
- Gửi trùng lời mời 2 lần → báo lỗi trùng.

## Ghi chú

- Invite code là của **mỗi user + mỗi course** — đăng nhập cùng user nhưng khác course
  sẽ có code khác.
- Nếu bạn test nhiều lần với cặp cũ (đã thành bạn rồi xóa), lời mời lại sẽ được tái sử
  dụng row cũ, `RewardGranted` giữ nguyên → không phát thưởng lần 2. Đúng thiết kế.
- Khóa học active hiện tại: `00000000-0000-0000-0003-000000000001` ("Học tiếng Anh với
  giao diện Tiếng Việt"). Pet khả dụng: Chó, Mèo, Trâu nước.
- Xóa toàn bộ user test (nếu muốn): tự chạy `DELETE FROM auth_users WHERE email IN (...)` —
  cascade xóa provider theo FK.
