/*CMD
  command: /pcAddMultiple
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

var isAdmin = (user.telegramid == 8805712913 || user.telegramid == "8805712913") || (user.telegramid == Bot.getProperty("admin_id")) || user.is_admin;
if (!isAdmin) return;

Bot.setProperty("admin_state_" + user.telegramid, "waiting_pc_multiple", "string");

var msg = "➕ <b>Add Multiple Post Channels</b>\n" +
  "<code>———————————————————————</code>\n\n" +
  "👉 <b>Send multiple Post Channels</b> (one per line, comma, or space separated):\n\n" +
  "<b>Example:</b>\n" +
  "<code>@ChannelOne</code>\n" +
  "<code>https://t.me/ChannelTwo</code>\n" +
  "<code>-1001234567890</code>\n\n" +
  "<i>(Bot must be Administrator with Post permission in each channel)</i>";

if (request && request.data && request.message) {
  try {
    Api.editMessageText({
      message_id: request.message.message_id,
      text: msg,
      parse_mode: "HTML",
      reply_markup: {
        inline_keyboard: [[{ text: "⬅️ Cancel & Back", callback_data: "/adminPostChannels", style: "primary" }]]
      }
    });
    return;
  } catch (e) {}
}

Api.sendMessage({
  chat_id: user.telegramid,
  text: msg,
  parse_mode: "HTML",
  reply_markup: {
    inline_keyboard: [[{ text: "⬅️ Cancel & Back", callback_data: "/adminPostChannels", style: "primary" }]]
  }
});
