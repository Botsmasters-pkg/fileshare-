/*CMD
  command: /fcStepType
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

var id = Bot.getProperty("temp_fc_id_" + user.telegramid, "");
if (!id) {
  Bot.runCommand("/fcAdd");
  return;
}

var rawType = (params || "").trim().toLowerCase();
var type = "public";
if (rawType.indexOf("request") !== -1) {
  type = "request";
} else if (rawType.indexOf("private") !== -1) {
  type = "private";
}

Bot.setProperty("temp_fc_type_" + user.telegramid, type, "string");
Bot.setProperty("admin_state_" + user.telegramid, "waiting_fc_link", "string");
Bot.setProperty("temp_last_text_" + user.telegramid, "", "string");

var typeLabel = (type === "request") ? "Join Request" : (type === "private" ? "Private" : "Public");
var exampleUrl = (type === "public") ? "https://t.me/example" : "https://t.me/+xxxxx";

var msg = "🔗 <b>Enter Join URL (Step 3/3)</b>\n" +
  "<code>———————————————————————</code>\n\n" +
  "• <b>Type:</b> <code>" + typeLabel + "</code>\n" +
  "• <b>Channel ID:</b> <code>" + id + "</code>\n\n" +
  "👉 <b>Send the Join URL for this channel:</b>\n" +
  "• Example: <code>" + exampleUrl + "</code>" +
  (type === "request" ? "\n\n⚡ <i>Pending Join Requests are verified automatically without admin approval.</i>" : "");

Api.sendMessage({
  chat_id: user.telegramid,
  text: msg,
  parse_mode: "HTML",
  reply_markup: {
    keyboard: [[{ text: "❌ Cancel", style: "danger" }]],
    resize_keyboard: true
  }
});
