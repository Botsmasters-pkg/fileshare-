/*CMD
  command: /createBatch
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
var chatId = (typeof chat !== "undefined" && chat && chat.chatid) ? chat.chatid : user.telegramid;

if (!isAdmin) {
  Api.sendMessage({
    chat_id: chatId,
    text: "🚫 <b>Access Denied:</b> Only administrators can create bulk uploads.",
    parse_mode: "HTML"
  });
  return;
}

var bulkKeyboard = [
  [
    { text: "✅ Done", style: "primary" },
    { text: "❌ Cancel", style: "primary" }
  ]
];

var msg = "📦 <b>Bulk Upload Mode: ACTIVE</b>\n" +
  "<code>———————————————————————</code>\n\n" +
  "Aap ab apni sabhi files ya text messages (Text Posts, Photos, Videos, Documents, Audio) bhej ya forward kar sakte hain.\n\n" +
  "🤫 <i>Items upload karte samay bot shant rahega (Silent Upload).\n" +
  "👉 <b>Sabhi bhej lene ke baad neeche diye gaye '✅ Done' button par click karein!</b></i>";

if (request && request.data && request.message) {
  try {
    Api.deleteMessage({
      chat_id: chatId,
      message_id: request.message.message_id
    });
  } catch (e) {}
}

Api.sendMessage({
  chat_id: chatId,
  text: msg,
  parse_mode: "HTML",
  reply_markup: { keyboard: bulkKeyboard, resize_keyboard: true }
});
