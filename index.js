const {
  Client, GatewayIntentBits, Partials, REST, Routes,
  SlashCommandBuilder, ChannelType, PermissionFlagsBits,
  EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle,
  StringSelectMenuBuilder
} = require("discord.js");
const fs = require("node:fs/promises");

const {
  DISCORD_TOKEN, CLIENT_ID, GUILD_ID,
  OWNER_USERNAME, TICKET_CATEGORY_ID, LOG_CHANNEL_ID
} = process.env;

for (const [key, value] of Object.entries({
  DISCORD_TOKEN, CLIENT_ID, GUILD_ID, OWNER_USERNAME, LOG_CHANNEL_ID
})) {
  if (!value) {
    console.error(`Thiếu biến môi trường: ${key}`);
    process.exit(1);
  }
}

const RED = 0xD62828;
const NAVY = 0x101D35;
const WHITE = 0xF4F7FC;
const stats = { opened: 0, closed: 0, claimed: 0, ratings: 0, scoreTotal: 0 };

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent, GatewayIntentBits.GuildMembers],
  partials: [Partials.Channel]
});

const commands = [
  new SlashCommandBuilder()
    .setName("ticket-panel")
    .setDescription("Đăng bảng tạo ticket Huy Ticket")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
  new SlashCommandBuilder()
    .setName("ticket-stats")
    .setDescription("Xem thống kê ticket Huy Ticket")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
].map(command => command.toJSON());

async function registerCommands() {
  const rest = new REST({ version: "10" }).setToken(DISCORD_TOKEN);
  await rest.put(Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID), { body: commands });
  console.log("Đã đăng ký slash commands.");
}

function panelEmbed() {
  return new EmbedBuilder()
    .setColor(RED)
    .setTitle("🔎 HUY TICKET・TICKET CENTER")
    .setDescription([
      "**TRUNG TÂM HỖ TRỢ THÀNH VIÊN**",
      "",
      "Chào mừng bạn đến với hệ thống hỗ trợ của chúng tôi.",
      "Chọn danh mục bên dưới để tạo một ticket riêng tư.",
      "",
      "🛠️ **Hỗ trợ** — Cần trợ giúp hoặc gặp lỗi.",
      "🚨 **Báo cáo** — Báo cáo hành vi vi phạm.",
      "⚖️ **Khiếu nại** — Gửi yêu cầu xem xét lại.",
      "💡 **Đóng góp** — Gửi ý tưởng và đề xuất.",
      "",
      "🔐 Nội dung ticket chỉ hiển thị với bạn và đội ngũ hỗ trợ."
    ].join("\n"))
    .setFooter({ text: "HUY TICKET • DETECTIVE SUPPORT SYSTEM" });
}

function ticketEmbed(user, category) {
  return new EmbedBuilder()
    .setColor(RED)
    .setTitle("🎫・TICKET ĐÃ ĐƯỢC TẠO")
    .setDescription([
      `Xin chào ${user}, đội ngũ hỗ trợ sẽ sớm phản hồi.`,
      "",
      `**Danh mục:** ${category}`,
      "**Trạng thái:** 🟡 Đang chờ hỗ trợ",
      "**Nhân viên:** Chưa có",
      "",
      "Vui lòng mô tả vấn đề rõ ràng và gửi bằng chứng nếu cần."
    ].join("\n"))
    .setFooter({ text: "HUY TICKET • Mọi hoạt động có thể được ghi lại." });
}

function ticketButtons() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("ticket_claim").setLabel("Nhận xử lý").setEmoji("🙋").setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId("ticket_close").setLabel("Đóng ticket").setEmoji("🔒").setStyle(ButtonStyle.Danger)
  );
}

function ratingRow() {
  return new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId("ticket_rating")
      .setPlaceholder("Đánh giá trải nghiệm hỗ trợ")
      .addOptions(
        { label: "1 sao - Chưa hài lòng", value: "1", emoji: "⭐" },
        { label: "2 sao", value: "2", emoji: "⭐" },
        { label: "3 sao - Bình thường", value: "3", emoji: "⭐" },
        { label: "4 sao", value: "4", emoji: "⭐" },
        { label: "5 sao - Rất hài lòng", value: "5", emoji: "⭐" }
      )
  );
}

function safeName(name) {
  return name.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").slice(0, 18) || "member";
}

async function makeTranscript(channel) {
  const messages = [];
  let before;
  while (messages.length < 500) {
    const batch = await channel.messages.fetch({ limit: 100, ...(before ? { before } : {}) });
    if (!batch.size) break;
    messages.push(...batch.values());
    before = batch.last().id;
    if (batch.size < 100) break;
  }
  messages.sort((a, b) => a.createdTimestamp - b.createdTimestamp);

  const escapeHtml = s => String(s).replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));

  const body = messages.map(m => {
    const files = [...m.attachments.values()].map(a =>
      `<div><a href="${escapeHtml(a.url)}">📎 ${escapeHtml(a.name || "Tệp đính kèm")}</a></div>`
    ).join("");
    return `<article><b>${escapeHtml(m.author.tag)}</b> <small>${new Date(m.createdTimestamp).toLocaleString("vi-VN")}</small><p>${escapeHtml(m.content || "")}</p>${files}</article>`;
  }).join("\n");

  return `<!doctype html><html lang="vi"><meta charset="utf-8"><title>Huy Ticket Transcript</title>
  <style>body{font:15px Arial;background:#101d35;color:#f4f7fc;padding:24px}h1{color:#ff5555}article{border-left:4px solid #d62828;background:#1b2b46;padding:12px;margin:12px 0;border-radius:6px}small{color:#aab8d0}a{color:#ffd166}p{white-space:pre-wrap}</style>
  <h1>🔎 HUY TICKET - TRANSCRIPT</h1><p>Kênh: ${escapeHtml(channel.name)}</p>${body}</html>`;
}

client.once("ready", () => {
  console.log(`Huy Ticket đã online: ${client.user.tag}`);
});

client.on("interactionCreate", async interaction => {
  try {
    if (interaction.isChatInputCommand()) {
      if (interaction.commandName === "ticket-panel") {
        await interaction.reply({ embeds: [panelEmbed()], components: [
          new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
              .setCustomId("ticket_category")
              .setPlaceholder("🎫 Chọn danh mục ticket")
              .addOptions(
                { label: "Hỗ trợ thành viên", value: "Hỗ trợ", emoji: "🛠️" },
                { label: "Báo cáo vi phạm", value: "Báo cáo", emoji: "🚨" },
                { label: "Khiếu nại", value: "Khiếu nại", emoji: "⚖️" },
                { label: "Đóng góp ý kiến", value: "Đóng góp", emoji: "💡" }
              )
          )
        ] });
      }

      if (interaction.commandName === "ticket-stats") {
        const average = stats.ratings ? (stats.scoreTotal / stats.ratings).toFixed(1) : "Chưa có";
        const embed = new EmbedBuilder().setColor(RED).setTitle("📊 HUY TICKET・THỐNG KÊ")
          .addFields(
            { name: "🎫 Đã mở", value: String(stats.opened), inline: true },
            { name: "🔒 Đã đóng", value: String(stats.closed), inline: true },
            { name: "🙋 Đã nhận", value: String(stats.claimed), inline: true },
            { name: "⭐ Điểm trung bình", value: String(average), inline: true }
          ).setFooter({ text: "Số liệu tính từ lần bot khởi động gần nhất." });
        await interaction.reply({ embeds: [embed], ephemeral: true });
      }
    }

    if (interaction.isStringSelectMenu() && interaction.customId === "ticket_category") {
      await interaction.deferReply({ ephemeral: true });
      const guild = interaction.guild;
      const existing = guild.channels.cache.find(c =>
        c.type === ChannelType.GuildText && c.topic?.includes(`ticket-owner:${interaction.user.id}`)
      );
      if (existing) {
        return interaction.editReply(`Bạn đã có ticket đang mở: ${existing}`);
      }

      const channel = await guild.channels.create({
        name: `ticket-${safeName(interaction.user.username)}`,
        type: ChannelType.GuildText,
        parent: TICKET_CATEGORY_ID || undefined,
        topic: `ticket-owner:${interaction.user.id} | category:${interaction.values[0]}`,
        permissionOverwrites: [
          { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
          { id: interaction.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles] },
          { id: client.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.AttachFiles] }
        ]
      });
      stats.opened++;
      await channel.send({ content: `${interaction.user}`, embeds: [ticketEmbed(interaction.user, interaction.values[0])], components: [ticketButtons()] });

      // Find the owner by exact Discord username in this server.
      let ownerMember = null;
      try {
        const members = await guild.members.fetch();
        ownerMember = members.find(member => member.user.username === OWNER_USERNAME);
      } catch (error) {
        console.error("Không thể tìm thành viên. Hãy bật Server Members Intent:", error);
      }

      if (ownerMember) {
        const dmEmbed = new EmbedBuilder()
          .setColor(RED)
          .setTitle("🔔 HUY TICKET • HỒ SƠ MỚI")
          .setDescription([
            "Có thành viên vừa tạo hồ sơ hỗ trợ.",
            "",
            `**Người tạo:** ${interaction.user.tag}`,
            `**Mã hồ sơ:** ${channel.id}`,
            `**Danh mục:** ${interaction.values[0]}`,
            `**Phòng riêng:** ${channel}`,
            "",
            "Nhấn vào liên kết phòng để vào hỗ trợ."
          ].join("\\n"))
          .setFooter({ text: "HUY TICKET • PRIVATE OWNER ALERT" });
        await ownerMember.send({ embeds: [dmEmbed] }).catch(err => {
          console.error("Không gửi được DM cho chủ bot (có thể người nhận tắt DM):", err.message);
        });
      } else {
        console.warn(`Không tìm thấy username chính xác: ${OWNER_USERNAME}`);
      }

      await interaction.editReply(`✅ Hồ sơ của bạn đã được tạo: ${channel}`);
    }

    if (interaction.isButton() && interaction.customId === "ticket_claim") {
      const guild = interaction.guild;
      const members = await guild.members.fetch();
      const ownerMember = members.find(member => member.user.username === OWNER_USERNAME);
      if (!ownerMember || interaction.user.id !== ownerMember.id) {
        return interaction.reply({ content: "Chỉ chủ sở hữu Huy Ticket mới được nhận xử lý ticket.", ephemeral: true });
      }
      const topic = interaction.channel.topic || "";
      if (topic.includes("claimed:")) return interaction.reply({ content: "Ticket này đã có người nhận.", ephemeral: true });
      await interaction.channel.setTopic(`${topic} | claimed:${interaction.user.id}`);
      stats.claimed++;
      await interaction.reply({ content: `🙋 ${interaction.user} đã nhận xử lý ticket này.` });
    }

    if (interaction.isButton() && interaction.customId === "ticket_close") {
      const topic = interaction.channel.topic || "";
      const ownerId = topic.match(/ticket-owner:(\d+)/)?.[1];
      const guildMembers = await interaction.guild.members.fetch();
      const ownerMember = guildMembers.find(member => member.user.username === OWNER_USERNAME);
      const isBotOwner = ownerMember && interaction.user.id === ownerMember.id;
      if (interaction.user.id !== ownerId && !isBotOwner) {
        return interaction.reply({ content: "Chỉ người tạo ticket hoặc Support mới có thể đóng ticket.", ephemeral: true });
      }
      await interaction.reply({ content: "🔒 Đang đóng ticket và tạo transcript...", ephemeral: true });
      const transcript = await makeTranscript(interaction.channel);
      const logChannel = await client.channels.fetch(LOG_CHANNEL_ID);
      if (logChannel?.isTextBased()) {
        await logChannel.send({
          embeds: [new EmbedBuilder().setColor(RED).setTitle("📁 Ticket đã đóng").addFields(
            { name: "Kênh", value: interaction.channel.name, inline: true },
            { name: "Người tạo", value: ownerId ? `<@${ownerId}>` : "Không rõ", inline: true },
            { name: "Đóng bởi", value: `${interaction.user}`, inline: true }
          )],
          files: [{ attachment: Buffer.from(transcript, "utf8"), name: `${interaction.channel.name}-transcript.html` }]
        });
      }
      stats.closed++;
      await interaction.channel.permissionOverwrites.edit(ownerId, { SendMessages: false }).catch(() => {});
      await interaction.channel.setName(`closed-${interaction.channel.name}`.slice(0, 90));
      await interaction.channel.send({
        embeds: [new EmbedBuilder().setColor(RED).setTitle("🔒 Ticket đã đóng").setDescription("Cảm ơn bạn đã sử dụng Huy Ticket. Hãy đánh giá trải nghiệm hỗ trợ bên dưới.")],
        components: [ratingRow()]
      });
    }

    if (interaction.isStringSelectMenu() && interaction.customId === "ticket_rating") {
      const score = Number(interaction.values[0]);
      stats.ratings++;
      stats.scoreTotal += score;
      await interaction.reply({ content: `⭐ Cảm ơn bạn đã đánh giá ${score}/5 cho Huy Ticket!`, ephemeral: true });
      const logChannel = await client.channels.fetch(LOG_CHANNEL_ID);
      if (logChannel?.isTextBased()) {
        await logChannel.send(`⭐ Đánh giá mới: **${score}/5** từ ${interaction.user} tại ${interaction.channel}.`);
      }
      await interaction.message.edit({ components: [] }).catch(() => {});
    }
  } catch (error) {
    console.error(error);
    const message = "Có lỗi xảy ra. Hãy báo quản trị viên kiểm tra log của bot.";
    if (interaction.deferred || interaction.replied) {
      await interaction.followUp({ content: message, ephemeral: true }).catch(() => {});
    } else {
      await interaction.reply({ content: message, ephemeral: true }).catch(() => {});
    }
  }
});

(async () => {
  try {
    await registerCommands();
    await client.login(DISCORD_TOKEN);
  } catch (error) {
    console.error("Không thể khởi động bot:", error);
    process.exit(1);
  }
})();
