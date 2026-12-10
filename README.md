# ♠ HUY Ticket Bot v2

Bản này **tự đăng/cập nhật bảng ticket khi bot khởi động**, không cần gõ `/ticket-panel`. Bảng dùng phong cách navy/đỏ/vàng, tiêu đề và nội dung tiếng Việt dài hơn, có biểu tượng ♠.

## 1) Railway Variables

Tạo các biến sau trong Railway → service → Variables:

- `DISCORD_TOKEN`: Bot token (không gửi cho ai, không đưa lên GitHub)
- `CLIENT_ID`: Application ID trong Discord Developer Portal
- `GUILD_ID`: ID server Discord
- `OWNER_USERNAME`: username Discord chính xác, ví dụ `haduchuy0842`
- `OWNER_USER_ID`: ID số của tài khoản chủ bot (khuyên dùng; nếu điền thì ưu tiên giá trị này)
- `TICKET_PANEL_CHANNEL_ID`: ID kênh văn bản muốn bot tự đăng bảng ticket
- `LOG_CHANNEL_ID`: ID kênh riêng tư để lưu transcript khi đóng ticket
- `TICKET_CATEGORY_ID`: (không bắt buộc) ID danh mục để chứa các kênh ticket

`TICKET_PANEL_CHANNEL_ID` và `LOG_CHANNEL_ID` nên là **hai kênh khác nhau**. Bot cần quyền View Channel, Send Messages, Read Message History, Embed Links, Attach Files, Manage Channels.

## 2) Discord Developer Portal

Bot → Privileged Gateway Intents:
- Bật **Server Members Intent**
- Bật **Message Content Intent**
- Save Changes

Nếu chưa bật hai mục trên, Discord sẽ báo `Used disallowed intents` và bot không thể online.

## 3) Railway

- Dùng service dạng worker/long-running service, không phải web app.
- Start command: `npm start`
- Build command: `npm install` (nếu Railway tự nhận package.json thì cũng được)
- Redeploy sau khi thêm/sửa Variables.

Khi bot online, nó sẽ tự tìm bảng cũ của chính bot trong `TICKET_PANEL_CHANNEL_ID` để cập nhật; nếu chưa có thì gửi bảng mới. Vì vậy restart không tạo thêm bảng trùng lặp trong 50 tin nhắn gần nhất.

Lưu ý: chạy 24/24 phụ thuộc gói/credit của Railway; nếu hết credit hoặc service bị dừng thì bot sẽ offline.
