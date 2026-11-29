/*CMD
  command: /editCaption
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
var targetChat = (typeof chat !== "undefined" && chat && chat.chatid) ? chat.chatid : user.telegramid;

if (!isAdmin) {
  Api.sendMessage({
    chat_id: targetChat,
    text: "🚫 <b>Access Denied:</b> Only administrators can edit captions.",
    parse_mode: "HTML"
  });
  return;
}
var targetId = params ? params.trim() : "";

var fileObj = targetId ? (Bot.getProperty("file_" + targetId) || Bot.getProperty(user.telegramid + "" + targetId)) : null;
var currCap = (fileObj && fileObj.caption) ? fileObj.caption : "None";

Bot.setProperty("user_caption_state_" + user.telegramid, "waiting_new_caption", "string");
Bot.setProperty("caption_target_file_" + user.telegramid, targetId, "string");

var txt = "✏️ <b>Edit File Caption</b>\n" +
  "<code>———————————————————————</code>\n\n" +
  (fileObj ? ("📁 <b>File:</b> <code>" + escapeHtml(fileObj.fileName || fileObj.file_name || "File") + "</code>\n") : "") +
  "<b>Current Caption:</b>\n<blockquote>" + (currCap === "None" ? "None" : currCap) + "</blockquote>\n\n" +
  "👉 <b>Apna naya caption neeche text message me likhkar bhejein:</b>\n\n" +
  "💡 <i>Tips: Aap Telegram me text select karke link laga sakte hain, ya markdown format likh sakte hain:</i>\n" +
  "<code>Setup must watch - [click here](https://t.me/example)</code>\n\n" +
  "<i>(Cancel karne ke liye '❌ Cancel' likhein)</i>";

Api.sendMessage({
  chat_id: targetChat,
  text: txt,
  parse_mode: "HTML"
});
