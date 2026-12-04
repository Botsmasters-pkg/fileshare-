/*CMD
  command: /pcList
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

function escapeHtml(str) {
  if (!str) return "";
  return str.toString()
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

var postChannels = Bot.getProperty("postChannels", []);
if (!Array.isArray(postChannels)) postChannels = [];

if (postChannels.length === 0) {
  var emptyMsg = "📋 <b>Post Channels List</b>\n<code>———————————————————————</code>\n\n<i>No Post Channels configured yet.</i>";
  var emptyKey = [
    [
      { text: "➕ Add Post Channel", callback_data: "/pcAdd", style: "primary" },
      { text: "➕ Add Multiple", callback_data: "/pcAddMultiple", style: "primary" }
    ],
    [{ text: "⬅️ Back to Post Channels", callback_data: "/adminPostChannels", style: "primary" }]
  ];
  if (request && request.data && request.message) {
    try {
      Api.editMessageText({
        message_id: request.message.message_id,
        text: emptyMsg,
        parse_mode: "HTML",
        reply_markup: { inline_keyboard: emptyKey }
      });
      return;
    } catch (e) {}
  }
  Api.sendMessage({ chat_id: user.telegramid, text: emptyMsg, parse_mode: "HTML", reply_markup: { inline_keyboard: emptyKey } });
  return;
}

var txt = "📋 <b>Configured Post Channels (" + postChannels.length + ")</b>\n<code>———————————————————————</code>\n\n";
var keyb = [];

for (var i = 0; i < postChannels.length; i++) {
  var ch = postChannels[i];
  var isEnabled = (ch.enabled !== false);
  var statusLabel = isEnabled ? "🟢 ENABLED" : "🔴 DISABLED";

  txt += "<b>" + (i + 1) + ". " + escapeHtml(ch.name || ch.id) + "</b>\n";
  txt += "• Target: <code>" + escapeHtml(ch.id) + "</code> | Type: <code>" + escapeHtml((ch.type || "public").toUpperCase()) + "</code>\n";
  txt += "• Status: " + statusLabel + "\n\n";

  keyb.push([
    { text: isEnabled ? ("⏸️ Disable #" + (i + 1)) : ("▶️ Enable #" + (i + 1)), callback_data: "/pcToggle " + i, style: "primary" },
    { text: "🗑️ Remove #" + (i + 1), callback_data: "/pcRemove " + i, style: "primary" }
  ]);
}

keyb.push([
  { text: "➕ Add Post Channel", callback_data: "/pcAdd", style: "primary" },
  { text: "➕ Add Multiple", callback_data: "/pcAddMultiple", style: "primary" }
]);
keyb.push([
  { text: "⬅️ Back to Post Channels", callback_data: "/adminPostChannels", style: "primary" }
]);

if (request && request.data && request.message) {
  try {
    Api.editMessageText({
      message_id: request.message.message_id,
      text: txt,
      parse_mode: "HTML",
      reply_markup: { inline_keyboard: keyb }
    });
    return;
  } catch (e) {}
}

Api.sendMessage({
  chat_id: user.telegramid,
  text: txt,
  parse_mode: "HTML",
  reply_markup: { inline_keyboard: keyb }
});
