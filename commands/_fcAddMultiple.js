/*CMD
  command: /fcAddMultiple
  help: 
  need_reply: false
  auto_retry_time: 
  folder: 
  answer: 
  keyboard: 
  aliases: 
  group: 
CMD*/

if (!user) return;

var isAdmin = (user.telegramid == 8710308658 || user.telegramid == "8710308658") || (user.telegramid == Bot.getProperty("admin_id")) || user.is_admin;
if (!isAdmin) return;

Bot.setProperty("admin_state_" + user.telegramid, "waiting_fc_multiple", "string");

var msg = "➕ <b>Add Multiple Force Join Channels</b>\n" +
  "<code>———————————————————————</code>\n\n" +
  "Send one or more channels (one per line or space/comma separated):\n\n" +
  "• <b>Public channels:</b>\n" +
  "<code>@ChannelOne</code>\n" +
  "<code>https://t.me/ChannelTwo</code>\n\n" +
  "• <b>Private / Join Request channels:</b>\n" +
  "<code>-1001234567890 | https://t.me/+InviteLink</code>\n" +
  "<code>-1009876543210 | https://t.me/+RequestLink | request</code>\n\n" +
  "<i>Note: Bot must be Administrator in every channel.</i>";

if (request && request.data && request.message) {
  try { Api.deleteMessage({ message_id: request.message.message_id, on_error: "/noop" }); } catch (e) {}
}

Api.sendMessage({
  chat_id: user.telegramid,
  text: msg,
  parse_mode: "HTML",
  reply_markup: {
    keyboard: [[{ text: "❌ Cancel", style: "primary" }]],
    resize_keyboard: true
  }
});
