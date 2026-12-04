/*CMD
  command: /adminBroadcast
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

Bot.setProperty("admin_state_" + user.telegramid, "waiting_broadcast", "string");

var allUsers = Bot.getProperty("allBotUsers", []);
if (!Array.isArray(allUsers)) allUsers = [];
var totalUsers = Math.max(allUsers.length, Bot.getProperty("total_users_count", 0) || 0);

var msg = "📢 <b>Broadcast System</b>\n" +
  "<code>———————————————————————</code>\n\n" +
  "👥 <b>Total Registered Users:</b> <b>" + totalUsers + "</b>\n\n" +
  "<b>Supported Broadcast Formats:</b>\n" +
  "• Text Message\n" +
  "• Photo (with optional caption)\n" +
  "• Video (with optional caption)\n" +
  "• Document (with optional caption)\n" +
  "• Audio / Voice (with optional caption)\n\n" +
  "👉 <b>Send the message or media you want to broadcast now:</b>";

var keyb = [
  [{ text: "⬅️ Cancel & Back", callback_data: "/admin", style: "primary" }]
];

if (request && request.data && request.message) {
  try {
    Api.editMessageText({
      message_id: request.message.message_id,
      text: msg,
      parse_mode: "HTML",
      reply_markup: { inline_keyboard: keyb }
    });
    return;
  } catch (e) {}
}

Api.sendMessage({
  chat_id: user.telegramid,
  text: msg,
  parse_mode: "HTML",
  reply_markup: { inline_keyboard: keyb }
});
