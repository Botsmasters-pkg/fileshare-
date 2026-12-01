/*CMD
  command: /postToChannels
  help: 
  need_reply: false
  auto_retry_time: 
  folder: 
  answer: 
  keyboard: 
  aliases: 
  group: 
CMD*/

if (!user || !params) return;

var isAdmin = (user.telegramid == 8710308658 || user.telegramid == "8710308658") || (user.telegramid == Bot.getProperty("admin_id")) || user.is_admin;
if (!isAdmin) return;

function escapeHtml(str) {
  if (!str) return "";
  return str.toString()
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

var targetKey = params.trim();
var file = Bot.getProperty("file_" + targetKey) || Bot.getProperty(user.telegramid + "" + targetKey);
if (!file) {
  Api.sendMessage({ chat_id: user.telegramid, text: "⚠️ <b>File not found.</b>", parse_mode: "HTML" });
  return;
}

var postChannels = Bot.getProperty("postChannels", []);
if (!Array.isArray(postChannels)) postChannels = [];

var enabledChannels = [];
for (var i = 0; i < postChannels.length; i++) {
  if (postChannels[i] && postChannels[i].enabled !== false && postChannels[i].id) {
    enabledChannels.push(postChannels[i]);
  }
}

if (enabledChannels.length === 0) {
  Api.sendMessage({
    chat_id: user.telegramid,
    text: "⚠️ <b>No enabled Post Channels configured.</b>\n\nGo to Admin Panel → Post Channel to add or enable channels.",
    parse_mode: "HTML"
  });
  return;
}

var verifiedBotUser = Bot.getProperty("bot_username") || (bot && bot.username);
var botUsername = (verifiedBotUser || (bot && bot.name) || "bot").replace("@", "");
var shareLink = verifiedBotUser ? ("https://t.me/" + botUsername + "?start=" + (file.uniqueKey || targetKey)) : (file.uniqueLink || ("https://t.me/" + botUsername + "?start=" + (file.uniqueKey || targetKey)));
var fName = file.fileName || "File";
var fType = (file.fileType || "document").toUpperCase();
var fSize = file.fileSize || "N/A";
var rawCap = (file.caption && file.caption.trim() !== "") ? ("\n\n📝 " + file.caption.trim().slice(0, 300)) : "";

var postText = "📁 <b>" + escapeHtml(fName) + "</b>\n" +
  "<code>———————————————————————</code>\n" +
  "🏷️ <b>Type:</b> <code>" + escapeHtml(fType) + "</code> | 📊 <b>Size:</b> <code>" + escapeHtml(fSize) + "</code>" +
  rawCap + "\n\n" +
  "🔗 <b>Download Link:</b>\n<code>" + escapeHtml(shareLink) + "</code>";

var postMarkup = {
  inline_keyboard: [[
    { text: "📥 Download File", url: shareLink, style: "primary" }
  ]]
};

var posted = 0;
var failed = 0;
var failedIds = [];

for (var c = 0; c < enabledChannels.length; c++) {
  var pCh = enabledChannels[c];
  try {
    Api.sendMessage({
      chat_id: pCh.id,
      text: postText,
      parse_mode: "HTML",
      reply_markup: postMarkup
    });
    posted++;
  } catch (e1) {
    try {
      Api.sendMessage({
        chat_id: pCh.id,
        text: postText.replace(/<[^>]+>/g, ""),
        reply_markup: postMarkup
      });
      posted++;
    } catch (e2) {
      failed++;
      failedIds.push(pCh.id);
    }
  }
}

Api.sendMessage({
  chat_id: user.telegramid,
  text: "📡 <b>Post Channels Delivery Report</b>\n<code>———————————————————————</code>\n\n" +
    "• Posted Successfully: <b>" + posted + " / " + enabledChannels.length + "</b>\n" +
    (failed > 0 ? ("• Failed Channels: <b>" + failed + "</b> (<code>" + escapeHtml(failedIds.join(", ")) + "</code>)\n") : "") +
    "• File: <code>" + escapeHtml(fName) + "</code>",
  parse_mode: "HTML"
});
