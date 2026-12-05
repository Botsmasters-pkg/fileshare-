/*CMD
  command: /fcAdd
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

Bot.setProperty("admin_state_" + user.telegramid, "waiting_fc_ref", "string");
Bot.setProperty("temp_fc_id_" + user.telegramid, "", "string");
Bot.setProperty("temp_fc_name_" + user.telegramid, "", "string");
Bot.setProperty("temp_fc_type_" + user.telegramid, "", "string");
Bot.setProperty("temp_fc_link_" + user.telegramid, "", "string");
Bot.setProperty("temp_last_text_" + user.telegramid, "", "string");

var msg = "➕ <b>Add Force Channel (Step 1/3)</b>\n" +
  "<code>———————————————————————</code>\n\n" +
  "👉 <b>Send the Channel Reference:</b>\n" +
  "• Forward a message from the channel\n" +
  "• Send <code>@channel_username</code>\n" +
  "• Or send the Numeric Chat ID (e.g. <code>-1001234567890</code>)";

if (request && request.data && request.message) {
  try {
    Api.deleteMessage({ message_id: request.message.message_id, on_error: "/noop" });
  } catch (e) {}
}

Api.sendMessage({
  chat_id: (typeof chat !== "undefined" && chat && chat.chatid) ? chat.chatid : user.telegramid,
  text: msg,
  parse_mode: "HTML",
  reply_markup: {
    keyboard: [[{ text: "❌ Cancel", style: "danger" }]],
    resize_keyboard: true
  }
});
