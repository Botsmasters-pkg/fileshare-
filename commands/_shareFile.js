/*CMD
  command: /shareFile
  help: 
  need_reply: false
  auto_retry_time: 
  folder: 
  answer: 
  keyboard: 
  aliases: 
  group: 
CMD*/

if (!params || !user) return;

var isAdmin = (user.telegramid == 8710308658 || user.telegramid == "8710308658") || (user.telegramid == Bot.getProperty("admin_id")) || user.is_admin;
if (!isAdmin) return;

function escapeHtml(str) {
  if (!str) return "";
  return str.toString()
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

var uniqueId = params.trim();
var file = Bot.getProperty("file_" + uniqueId) || Bot.getProperty(user.telegramid + "" + uniqueId);
var verifiedBotUser = Bot.getProperty("bot_username") || (bot && bot.username);
var botUsername = (verifiedBotUser || (bot && bot.name) || "bot").replace("@", "");

var shareLink = verifiedBotUser ? ("https://t.me/" + botUsername + "?start=" + uniqueId) : ((file && file.uniqueLink) ? file.uniqueLink : ("https://t.me/" + botUsername + "?start=" + uniqueId));

var shareButton = [
  [{ text: "📤 Share Link", url: "https://t.me/share/url?url=" + encodeURIComponent(shareLink) + "&text=" + encodeURIComponent("Download this file from Telegram:"), style: "primary" }]
];

Api.sendMessage({
  chat_id: (typeof chat !== "undefined" && chat && chat.chatid) ? chat.chatid : (typeof user !== "undefined" && user && user.telegramid ? user.telegramid : null),
  text: "<b>🔗 Shareable Link Generated!</b>\n" +
    "<code>———————————————————————</code>\n" +
    "Anyone with this link can download your file:\n\n" +
    "<code>" + escapeHtml(shareLink) + "</code>",
  parse_mode: "HTML",
  reply_markup: { inline_keyboard: shareButton }
});
