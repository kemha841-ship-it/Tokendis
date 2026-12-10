require('dotenv').config();
const {
  Client, GatewayIntentBits, Partials, EmbedBuilder, ActionRowBuilder,
  ButtonBuilder, ButtonStyle, StringSelectMenuBuilder, PermissionsBitField, ChannelType,
  AttachmentBuilder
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
const OWNER_ID = process.env.OWNER_USER_ID || null;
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
      '**CHÀO MỪNG BẠN ĐẾN VỚI HUY SUPPORT CENTER**\n' +
      '━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n' +
      'Chúng tôi xây dựng hệ thống Ticket nhằm tiếp nhận, quản lý và giải quyết các vấn đề của thành viên một cách chuyên nghiệp, minh bạch và có tổ chức. Mỗi yêu cầu sẽ được tạo thành một hồ sơ riêng biệt, giúp quá trình trao đổi giữa thành viên và đội ngũ phụ trách diễn ra thuận tiện, riêng tư và dễ theo dõi.\n\n' +
      '**♠ QUY TRÌNH TIẾP NHẬN**\n' +
      '**01 — LỰA CHỌN DANH MỤC:** Chọn đúng chủ đề phù hợp với vấn đề bạn đang gặp phải để yêu cầu được phân loại chính xác.\n' +
      '**02 — TẠO HỒ SƠ RIÊNG:** Hệ thống tự động tạo một kênh trao đổi riêng. Chỉ người gửi, chủ hệ thống và nhân sự được cấp quyền mới có thể truy cập.\n' +
      '**03 — TIẾP NHẬN VÀ XỬ LÝ:** Trình bày vấn đề rõ ràng, cung cấp thông tin cần thiết và hình ảnh minh họa nếu có. Đội ngũ phụ trách sẽ xem xét và phản hồi tại hồ sơ.\n' +
      '**04 — HOÀN TẤT:** Khi vấn đề được giải quyết, hồ sơ sẽ được đóng và bản ghi trao đổi được gửi riêng cho chủ hệ thống.\n\n' +
      '**♠ NGUYÊN TẮC SỬ DỤNG**\n' +
      '• Không tạo nhiều ticket cho cùng một vấn đề.\n' +
      '• Không gửi mật khẩu, mã OTP hoặc thông tin đăng nhập.\n' +
      '• Luôn giữ thái độ lịch sự và cung cấp thông tin trung thực.\n' +
      '• Không sử dụng hệ thống để spam, đùa giỡn hoặc gây ảnh hưởng đến nhân sự.\n' +
      '• Vui lòng kiên nhẫn chờ phản hồi và bổ sung thông tin khi được yêu cầu.\n\n' +
      '**♠ CÁC BỘ PHẬN TIẾP NHẬN**\n' +
      '🛟 **Hỗ trợ:** Giải đáp thắc mắc, hướng dẫn sử dụng và xử lý sự cố.\n' +
      '🚨 **Báo cáo:** Tiếp nhận phản ánh về hành vi vi phạm hoặc sự cố.\n' +
      '⚖️ **Khiếu nại:** Gửi yêu cầu xem xét lại quyết định hoặc quyền lợi.\n' +
      '♠ **Đóng góp:** Đề xuất ý tưởng và phản hồi nhằm cải thiện máy chủ.\n' +
      '━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n' +
      '*Every request matters. Every case deserves attention.*'
    )
    .addFields(
      { name: '♠ HỖ TRỢ', value: 'Cần trợ giúp hoặc hướng dẫn sử dụng.', inline: true },
      { name: '♠ BÁO CÁO', value: 'Báo cáo thành viên hoặc sự cố.', inline: true },
      { name: '♠ KHIẾU NẠI', value: 'Gửi phản hồi cần xem xét.', inline: true },
      { name: '♠ ĐÓNG GÓP', value: 'Đề xuất ý tưởng cho máy chủ.', inline: true }
    )
    .setFooter({ text: 'HUY TICKET SYSTEM • PRIVATE SUPPORT • Vui lòng chọn danh mục bên dưới' })
    .setTimestamp();
}

function panelRows() {
  const menu = new StringSelectMenuBuilder()
    .setCustomId('ticket_category_select')
    .setPlaceholder('🎫  Chọn danh mục ticket để bắt đầu')
    .setMinValues(1)
    .setMaxValues(1)
    .addOptions(
      { label: 'Hỗ trợ', description: 'Giải đáp thắc mắc và hướng dẫn sử dụng', value: 'support', emoji: '🛟' },
      { label: 'Báo cáo', description: 'Báo cáo thành viên hoặc sự cố', value: 'report', emoji: '🚨' },
      { label: 'Khiếu nại', description: 'Yêu cầu xem xét lại một vấn đề', value: 'appeal', emoji: '⚖️' },
      { label: 'Đóng góp', description: 'Gửi ý tưởng và đề xuất cải thiện', value: 'suggest', emoji: '♠' }
    );
  return [new ActionRowBuilder().addComponents(menu)];
}

async function publishPanel() {
  const guild = await client.guilds.fetch(GUILD_ID);
  const channel = await guild.channels.fetch(PANEL_CHANNEL_ID);
  if (!channel || !channel.isTextBased() || channel.isDMBased()) {
    throw new Error('TICKET_PANEL_CHANNEL_ID không trỏ tới kênh văn bản trong server.');
  }
  const owner = await getOwner(guild);
  const panelContent = owner ? `👑 **NGƯỜI QUẢN LÝ HỆ THỐNG:** ${owner}` : '👑 **NGƯỜI QUẢN LÝ:** @haduchuy0842';
  const recent = await channel.messages.fetch({ limit: 50 });
  const existing = recent.find(m => m.author.id === client.user.id && m.embeds[0]?.title === '♠  PHÒNG ĐIỀU TRA • TRUNG TÂM HỖ TRỢ');
  if (existing) {
    await existing.edit({ content: panelContent, embeds: [panelEmbed()], components: panelRows() });
    console.log(`Đã cập nhật ticket panel trong #${channel.name}.`);
  } else {
    await channel.send({ content: panelContent, embeds: [panelEmbed()], components: panelRows() });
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
    .addFields({ name: 'Danh mục', value: type.toUpperCase(), inline: true }, { name: 'Người gửi', value: `${interaction.user}\\nID: ${interaction.user.id}`, inline: true })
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
  try {
    await owner.send({
      content: `♠ **HỒ SƠ ĐÃ ĐÓNG — BẢN GHI ĐÍNH KÈM**\nNgười tạo: <@${ownerMatch[1]}> (ID: ${ownerMatch[1]})\nServer: **${interaction.guild.name}**\nTicket: **${interaction.channel.name}**`,
      files: [file]
    });
  } catch (dmError) {
    console.error('Không gửi được transcript qua DM cho chủ bot:', dmError);
    const log = await client.channels.fetch(LOG_CHANNEL_ID).catch(() => null);
    if (log?.isTextBased()) await log.send({ content: `Không gửi được DM transcript cho chủ bot. Bản ghi dự phòng: **${interaction.channel.name}**`, files: [file] }).catch(() => {});
  }
  await interaction.channel.permissionOverwrites.edit(ownerMatch[1], { SendMessages: false }).catch(() => {});
  await interaction.channel.setTopic(`${topic.replace('ticket-status:open','ticket-status:closed')}; closed-by:${interaction.user.id}`);
  await interaction.channel.setName(`closed-${interaction.channel.name}`.slice(0, 90));
  ticketStats.closed++;
  await interaction.editReply('♠ Đã đóng hồ sơ. Bot đã gửi bản ghi vào DM riêng của chủ hệ thống (nếu DM được mở).');
}

client.once('ready', async () => {
  console.log(`♠ Bot đã online: ${client.user.tag}`);
  try { await publishPanel(); }
  catch (e) { console.error('Không thể tự gửi/cập nhật panel:', e); }
});

client.on('interactionCreate', async interaction => {
  try {
    if (interaction.isStringSelectMenu() && interaction.customId === 'ticket_category_select') {
      const selected = interaction.values[0];
      const validTypes = ['support', 'report', 'appeal', 'suggest'];
      if (!validTypes.includes(selected)) return;
      return await createTicket(interaction, selected);
    }
    if (!interaction.isButton()) return;
    const openTypes = { open_support: 'support', open_report: 'report', open_appeal: 'appeal', open_suggest: 'suggest' };
    if (openTypes[interaction.customId]) return await createTicket(interaction, openTypes[interaction.customId]);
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
