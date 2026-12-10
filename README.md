# Huy Ticket — Private Owner Edition

Discord ticket bot bằng JavaScript + discord.js.

## Tính năng
- Bảng ticket với menu danh mục
- Kênh riêng tư: chỉ người tạo ticket và chủ bot xem được
- DM thông báo cho chủ bot khi có ticket mới
- Chủ bot có thể Claim và đóng ticket
- Đóng ticket và xuất transcript HTML vào log channel
- Đánh giá 1–5 sao
- Lệnh `/ticket-stats`

## GitHub / Render
1. Tạo Discord Application và Bot trong Discord Developer Portal.
2. Bật **Server Members Intent** trong mục Bot (bắt buộc để tìm username chủ bot).
3. Bật **Message Content Intent** trong mục Bot (để lấy nội dung transcript).
4. Tải các file trong thư mục này lên GitHub.
5. Trên Render, tạo Background Worker từ repository.
6. Build Command: `npm install`; Start Command: `npm start`.
7. Thêm Environment Variables trên Render:
   - `DISCORD_TOKEN`: bot token — chỉ nhập trên Render, không đưa lên GitHub.
   - `CLIENT_ID`: Application ID.
   - `GUILD_ID`: Server ID.
   - `OWNER_USERNAME`: username Discord chính xác của chủ bot, ví dụ `haduchuy0842`.
   - `LOG_CHANNEL_ID`: ID kênh nhận transcript và đánh giá.
   - `TICKET_CATEGORY_ID`: (không bắt buộc) ID category chứa ticket.

## Quyền Discord
Bot cần View Channels, Send Messages, Read Message History, Manage Channels, Attach Files, Embed Links. Không cần Administrator. Người tạo ticket và bot cần quyền xem kênh. Bot role phải đủ cao để quản lý kênh ticket.

## Lưu ý quan trọng
- Tìm chủ bot bằng username chính xác trong server; chủ bot phải tham gia server.
- Discord cần bật Server Members Intent để bot tra cứu thành viên.
- DM có thể thất bại nếu chủ bot chặn tin nhắn riêng từ thành viên server.
- Chỉ người tạo và chủ bot được cấp quyền xem kênh ticket; không cấp quyền cho role Support.
- `/ticket-stats` trong bản đầu đếm từ lần bot khởi động gần nhất; số liệu sẽ reset khi worker khởi động lại.
- Transcript lấy tối đa 500 tin nhắn gần nhất và gửi file HTML vào log channel.
- Không bao giờ đưa `DISCORD_TOKEN` vào code hoặc GitHub.
