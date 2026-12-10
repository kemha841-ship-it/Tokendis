require('dotenv').config();
const {
  Client, GatewayIntentBits, Partials, EmbedBuilder, ActionRowBuilder,
  ButtonBuilder, ButtonStyle, PermissionsBitField, ChannelType,
  AttachmentBuilder, StringSelectMenuBuilder, ActivityType
} = require('discord.js');

const required = ['DISCORD_TOKEN', 'CLIENT_ID', 'GUILD_ID', 'TICKET_PANEL_CHANNEL_ID', 'LOG_CHANNEL_ID'];
const missing = required.filter(k => !process.env[k]);
if (missing.length) {
  console.error(`Thiếu biến môi trường: ${missing.join(', ')}`);
  process.exit(1);
}

const TOKEN = process.env.DISCORD_TOKEN;
const GUILD_ID = process.env.GUILD_ID;
const PANEL_CHANNEL_ID = process.env.TICKET_PANEL_CHANNEL_ID;
const LOG_CHANNEL_ID = process.env.LOG_CHANNEL_ID;
const CATEGORY_ID = process.env.TICKET_CATEGORY_ID || null;
const OWNER_ID = process.env.OWNER_USER_ID || '1172730162517905429';
const OWNER_USERNAME = (process.env.OWNER_USERNAME || '').toLowerCase();
const BRAND = '♠  HUY • PRIVATE SUPPORT';
const NAVY = 0x101D35;
const RED = 0xC6283D;
const GOLD = 0xD6B56D;

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ],
  partials: [Partials.Channel, Partials.Message, Partials.User]
});

const ticketStats = { opened: 0, closed: 0 };

async function getOwner(guild) {
  if (OWNER_ID) return await client.users.fetch(OWNER_ID).catch(() => null);
  if (!OWNER_USERNAME) return null;
  const members = await guild.members.fetch();
  const found = members.find(m => m.user.username.toLowerCase() === OWNER_USERNAME);
  return found?.user || null;
}

function panelEmbed() {
  return new EmbedBuilder()
    .setColor(RED)
    .setAuthor({ name: BRAND })
    .setTitle('♠  PHÒNG ĐIỀU TRA • TRUNG TÂM HỖ TRỢ')
    .setDescription(
      '**Chào mừng bạn đến với bộ phận hỗ trợ của HUY.**\n' +
      '━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n' +
      'Mọi yêu cầu đều được tiếp nhận riêng tư. Hãy chọn đúng bộ phận bên dưới để mở hồ sơ hỗ trợ.\n\n' +
      '**QUY TRÌNH TIẾP NHẬN**\n' +
      '♠  **01 — Gửi yêu cầu:** Chọn một danh mục phù hợp.\n' +
      '♠  **02 — Hồ sơ riêng:** Bot tạo một kênh chỉ bạn và đội ngũ phụ trách nhìn thấy.\n' +
      '♠  **03 — Trao đổi:** Mô tả vấn đề rõ ràng, đính kèm ảnh nếu cần.\n' +
      '♠  **04 — Hoàn tất:** Nhân viên xác nhận và đóng hồ sơ khi đã xử lý.\n\n' +
      '**LƯU Ý TRƯỚC KHI GỬI**\n' +
      '• Không tạo nhiều ticket cho cùng một vấn đề.\n' +
      '• Không gửi mật khẩu, mã xác minh hoặc thông tin cá nhân nhạy cảm.\n' +
      '• Giữ thái độ lịch sự và cung cấp thông tin chính xác.\n' +
      '• Ticket giả mạo hoặc spam có thể bị từ chối.\n' +
      '━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n' +
      '*♠ HUY SUPPORT • PRIVATE • PROFESSIONAL*\n\n' +
      '**👑 NGƯỜI QUẢN LÝ HỆ THỐNG**\n' +
      '♠ Chủ sở hữu: <@1172730162517905429>\n' +
      'Nhấn vào tên để xem hồ sơ Discord của chủ hệ thống.\n\n' +
      '**🛡️ SUPPORT TEAM**\n' +
      '<@1172730162517905429> — OWNER • SUPPORTER'
    )
    .addFields(
      { name: '♠  HỖ TRỢ', value: 'Cần trợ giúp hoặc hướng dẫn sử dụng.', inline: true },
      { name: '♠  BÁO CÁO', value: 'Báo cáo thành viên hoặc sự cố.', inline: true },
      { name: '♠  KHIẾU NẠI', value: 'Gửi phản hồi về quyết định/dịch vụ.', inline: true },
      { name: '♠  ĐÓNG GÓP', value: 'Đề xuất ý tưởng và cải thiện máy chủ.', inline: true }
    )
    .setFooter({ text: 'HUY TICKET SYSTEM  •  Hồ sơ được xử lý riêng tư' })
    .setTimestamp();
}

function panelRows() {
  const menu = new StringSelectMenuBuilder()
    .setCustomId('ticket_category')
    .setPlaceholder('🎫 Chọn danh mục để mở ticket')
    .addOptions(
      { label: 'Hỗ trợ', value: 'support', description: 'Giải đáp thắc mắc và hướng dẫn sử dụng', emoji: '🛟' },
      { label: 'Báo cáo', value: 'report', description: 'Báo cáo thành viên hoặc sự cố', emoji: '🚨' },
      { label: 'Khiếu nại', value: 'appeal', description: 'Yêu cầu xem xét quyết định hoặc dịch vụ', emoji: '⚖️' },
      { label: 'Đóng góp', value: 'suggest', description: 'Đề xuất ý tưởng cải thiện máy chủ', emoji: '♠' }
    );
  return [new ActionRowBuilder().addComponents(menu)];
}

async function publishPanel() {
  const guild = await client.guilds.fetch(GUILD_ID);
  const channel = await guild.channels.fetch(PANEL_CHANNEL_ID);
  if (!channel || !channel.isTextBased() || channel.isDMBased()) {
    throw new Error('TICKET_PANEL_CHANNEL_ID không trỏ tới kênh văn bản trong server.');
  }
  const recent = await channel.messages.fetch({ limit: 50 });
  const existing = recent.find(m => m.author.id === client.user.id && m.embeds[0]?.title === '♠  PHÒNG ĐIỀU TRA • TRUNG TÂM HỖ TRỢ');
  if (existing) {
    await existing.edit({ embeds: [panelEmbed()], components: panelRows() });
    console.log(`Đã cập nhật ticket panel trong #${channel.name}.`);
  } else {
    await channel.send({ embeds: [panelEmbed()], components: panelRows() });
    console.log(`Đã tự động gửi ticket panel trong #${channel.name}.`);
  }
}

function safeChannelName(name) {
  return name.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').slice(0, 18) || 'member';
}

async function createTicket(interaction, type) {
  const guild = interaction.guild;
  const already = guild.channels.cache.find(c => c.type === ChannelType.GuildText && c.topic?.includes(`ticket-owner:${interaction.user.id}`) && c.topic?.includes('ticket-status:open'));
  if (already) {
    return interaction.reply({ content: `♠ Bạn đang có một hồ sơ chưa đóng: ${already}`, ephemeral: true });
  }
  const owner = await getOwner(guild);
  if (!owner) throw new Error('Không tìm thấy chủ bot. Hãy kiểm tra OWNER_USER_ID hoặc OWNER_USERNAME.');
  const perms = [
    { id: guild.roles.everyone.id, deny: [PermissionsBitField.Flags.ViewChannel] },
    { id: interaction.user.id, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.ReadMessageHistory, PermissionsBitField.Flags.AttachFiles, PermissionsBitField.Flags.EmbedLinks] },
    { id: owner.id, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.ReadMessageHistory, PermissionsBitField.Flags.ManageMessages] },
    { id: client.user.id, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.ReadMessageHistory, PermissionsBitField.Flags.ManageChannels, PermissionsBitField.Flags.ManageMessages, PermissionsBitField.Flags.AttachFiles, PermissionsBitField.Flags.EmbedLinks] }
  ];
  const channel = await guild.channels.create({
    name: `${type}-${safeChannelName(interaction.user.username)}`,
    type: ChannelType.GuildText,
    parent: CATEGORY_ID || undefined,
    topic: `ticket-owner:${interaction.user.id}; ticket-status:open; ticket-type:${type}`,
    permissionOverwrites: perms
  });
  ticketStats.opened++;
  const embed = new EmbedBuilder()
    .setColor(NAVY)
    .setAuthor({ name: BRAND })
    .setTitle(`♠  HỒ SƠ #${channel.name.toUpperCase()}`)
    .setDescription(
      `Xin chào ${interaction.user}. Hồ sơ của bạn đã được tạo thành công.\n\n` +
      '**Vui lòng trình bày theo mẫu:**\n' +
      '1. **Vấn đề:** Bạn đang cần hỗ trợ điều gì?\n' +
      '2. **Thời điểm:** Sự việc xảy ra khi nào?\n' +
      '3. **Thông tin liên quan:** Cung cấp nội dung/ảnh minh họa cần thiết.\n\n' +
      '♠ Nhân viên phụ trách sẽ phản hồi tại đây. Không gửi mật khẩu hoặc mã xác minh.'
    )
    .addFields({ name: 'Danh mục', value: type.toUpperCase(), inline: true }, { name: 'Người gửi', value: `${interaction.user.tag}`, inline: true })
    .setColor(RED).setFooter({ text: 'HUY TICKET SYSTEM • PRIVATE CASE FILE' }).setTimestamp();
  const controls = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('ticket_claim').setLabel('Nhận xử lý').setEmoji('♠').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('ticket_close').setLabel('Đóng hồ sơ').setEmoji('🔒').setStyle(ButtonStyle.Danger)
  );
  await channel.send({ content: `${interaction.user} • ${owner}`, embeds: [embed], components: [controls] });
  await interaction.reply({ content: `♠ Hồ sơ riêng đã được mở: ${channel}`, ephemeral: true });
  await owner.send({ embeds: [new EmbedBuilder().setColor(GOLD).setTitle('♠  CÓ HỒ SƠ HỖ TRỢ MỚI').setDescription(`Người gửi: **${interaction.user.tag}**\nDanh mục: **${type}**\nKênh: ${channel}\nServer: **${guild.name}**`).setTimestamp()] }).catch(() => {});
}

async function closeTicket(interaction) {
  const topic = interaction.channel.topic || '';
  const ownerMatch = topic.match(/ticket-owner:(\d+)/);
  if (!ownerMatch) return interaction.reply({ content: 'Đây không phải kênh ticket hợp lệ.', ephemeral: true });
  const owner = await getOwner(interaction.guild);
  if (!owner || interaction.user.id !== owner.id) return interaction.reply({ content: 'Chỉ chủ bot mới được đóng hồ sơ.', ephemeral: true });
  await interaction.deferReply({ ephemeral: true });
  const messages = await interaction.channel.messages.fetch({ limit: 100 });
  const transcript = [...messages.values()].sort((a,b) => a.createdTimestamp - b.createdTimestamp).map(m => {
    const body = (m.content || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
    const files = [...m.attachments.values()].map(a => `<a href="${a.url}">[tệp đính kèm]</a>`).join(' ');
    return `<p><b>${m.author.tag}</b> <small>${new Date(m.createdTimestamp).toLocaleString('vi-VN')}</small><br>${body} ${files}</p>`;
  }).join('\n');
  const html = `<!doctype html><html lang="vi"><meta charset="utf-8"><title>Huy Ticket Transcript</title><body style="font-family:Arial;background:#101827;color:#eee;padding:24px"><h1>♠ HUY • TICKET TRANSCRIPT</h1><p>${interaction.channel.name}</p>${transcript}</body></html>`;
  const file = new AttachmentBuilder(Buffer.from(html, 'utf8'), { name: `${interaction.channel.name}-transcript.html` });
  await owner.send({ content: `♠ **Hồ sơ đã đóng:** ${interaction.channel.name}\n**Người tạo:** <@${ownerMatch[1]}> (ID: ${ownerMatch[1]})\nBản ghi cuộc trò chuyện được đính kèm bên dưới.`, files: [file] });
  const closedChannelName = interaction.channel.name;
  const log = await client.channels.fetch(LOG_CHANNEL_ID).catch(() => null);
  if (log?.isTextBased()) {
    const notice = await log.send({
      content: `♠ Hồ sơ đã đóng: **${closedChannelName}** • Transcript đã gửi DM cho chủ bot.`
    }).catch(err => {
      console.error('Không gửi được thông báo đóng ticket:', err);
      return null;
    });
    // Tự xóa thông báo nhật ký sau 60 giây để tránh làm trôi kênh.
    if (notice) setTimeout(() => notice.delete().catch(() => {}), 60_000);
  }

  ticketStats.closed++;
  await interaction.editReply('♠ Đã đóng hồ sơ. Transcript đã được gửi vào DM riêng của chủ hệ thống. Kênh này sẽ tự xóa sau 5 giây.');

  // Xóa hẳn kênh ticket sau khi đã gửi transcript và thông báo.
  setTimeout(() => {
    interaction.channel.delete('Ticket đã đóng; transcript đã gửi vào DM chủ bot.')
      .catch(err => console.error('Không thể tự xóa kênh ticket:', err));
  }, 5_000);
}

client.once('ready', async () => {
  console.log(`♠ Bot đã online: ${client.user.tag}`);
  // Hiển thị trạng thái hoạt động dạng Playing với biểu tượng tay cầm trên Discord.
  client.user.setPresence({
    activities: [{ name: '♠️ HUY SYSTEM', type: ActivityType.Playing }],
    status: 'online'
  });
  try { await publishPanel(); }
  catch (e) { console.error('Không thể tự gửi/cập nhật panel:', e); }
});

client.on('interactionCreate', async interaction => {
  try {
    if (interaction.isStringSelectMenu() && interaction.customId === 'ticket_category') {
      const type = interaction.values[0];
      if (!['support', 'report', 'appeal', 'suggest'].includes(type)) return;
      return await createTicket(interaction, type);
    }
    if (!interaction.isButton()) return;
    if (interaction.customId === 'ticket_claim') {
      const owner = await getOwner(interaction.guild);
      if (!owner || interaction.user.id !== owner.id) return interaction.reply({ content: 'Chỉ chủ bot mới được nhận xử lý ticket.', ephemeral: true });
      await interaction.reply({ content: `♠ ${interaction.user} đã nhận xử lý hồ sơ này.` });
    }
    if (interaction.customId === 'ticket_close') return await closeTicket(interaction);
  } catch (e) {
    console.error(e);
    const msg = `Có lỗi: ${e.message || 'Không xác định'}`;
    if (interaction.deferred || interaction.replied) await interaction.followUp({ content: msg, ephemeral: true }).catch(() => {});
    else await interaction.reply({ content: msg, ephemeral: true }).catch(() => {});
  }
});

client.login(TOKEN).catch(err => { console.error('Không thể đăng nhập Discord:', err); process.exit(1); });
