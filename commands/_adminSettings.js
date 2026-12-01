/*CMD
  command: /adminSettings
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

function escapeHtml(str) {
  if (!str) return "";
  return str.toString()
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

Bot.setProperty("admin_state_" + user.telegramid, "", "string");

var storageChannel = Bot.getProperty("storageChannel", "-1004304151228");
var botUsername = (Bot.getProperty("bot_username") || (bot && bot.username) || (bot && bot.name) || "bot").replace("@", "");

var msg = "⚙️ <b>Bot Settings</b>\n" +
  "<code>———————————————————————</code>\n\n" +
  "• <b>Bot Username:</b> @" + escapeHtml(botUsername) + "\n" +
  "• <b>Storage Channel:</b> <code>" + escapeHtml(storageChannel) + "</code>\n\n" +
  "Select a setting to configure:";

var keyb = [
  [
    { text: "🏷️ Storage Channel", callback_data: "/adminStorage", style: "primary" },
    { text: "👋 Welcome Message", callback_data: "/adminWelcome", style: "primary" }
  ],
  [
    { text: "🆘 Support Settings", callback_data: "/adminSupport", style: "primary" },
    { text: "💾 CSV Export", callback_data: "/adminExport", style: "primary" }
  ],
  [
    { text: "🤖 Refresh Bot Info", callback_data: "/refreshBotInfo", style: "primary" }
  ],
  [
    { text: "⬅️ Back to Admin Panel", callback_data: "/admin", style: "primary" }
  ]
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
