/*CMD
  command: /pcAdd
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

Bot.setProperty("admin_state_" + user.telegramid, "waiting_pc_single", "string");

var msg = "➕ <b>Add Post Channel</b>\n" +
  "<code>———————————————————————</code>\n\n" +
  "👉 <b>Send the Channel Username or Numeric Chat ID:</b>\n" +
  "• Public Channel: <code>@MyPostChannel</code> or <code>https://t.me/MyPostChannel</code>\n" +
  "• Private Channel: <code>-1001234567890</code>\n" +
  "• Or simply <b>forward any post</b> from that channel here!\n\n" +
  "<i>(Note: Make sure the bot is added as Administrator with Post Messages permission)</i>";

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
