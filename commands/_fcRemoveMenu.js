/*CMD
  command: /fcRemoveMenu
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

var rawChannels = Bot.getProperty("forceChannels", []);
if (!Array.isArray(rawChannels)) rawChannels = [];
var forceChannels = [];
for (var k = 0; k < rawChannels.length; k++) {
  var c = rawChannels[k];
  if (c && c.id && c.id.indexOf("/fc") === -1 && (!c.link || c.link.indexOf("/fc") === -1)) {
    forceChannels.push(c);
  }
}
if (forceChannels.length !== rawChannels.length) {
  Bot.setProperty("forceChannels", forceChannels, "json");
}

if (forceChannels.length === 0) {
  Bot.setProperty("admin_state_" + user.telegramid, "", "string");
  Bot.sendMessage("⚠️ No Force Join channels configured to remove.");
  Bot.runCommand("/adminForceChannel");
  return;
}

Bot.setProperty("admin_state_" + user.telegramid, "waiting_fc_remove_select", "string");

var msg = "🗑 <b>REMOVE CHANNEL</b>\n" +
  "<code>———————————————————————</code>\n\n" +
  "Select a channel button below OR send its Numeric Chat ID:\n\n";

var keyb = [];
var row = [];
for (var i = 0; i < forceChannels.length; i++) {
  var ch = forceChannels[i];
  var chName = ch.name || ch.id;
  var typeLabel = (ch.type === "request") ? "Join Request" : (ch.type === "private" ? "Private" : "Public");
  msg += "<b>" + (i + 1) + ". " + escapeHtml(chName) + "</b> (" + typeLabel + ")\n" +
    "   ID: <code>" + escapeHtml(ch.id) + "</code>\n\n";

  var btnTitle = (i + 1) + ". " + chName.slice(0, 18);
  row.push({ text: btnTitle, style: "danger" });
  if (row.length === 2) {
    keyb.push(row);
    row = [];
  }
}
if (row.length > 0) keyb.push(row);
keyb.push([{ text: "❌ Cancel", style: "danger" }]);

if (request && request.data && request.message) {
  try {
    Api.deleteMessage({ message_id: request.message.message_id, on_error: "/noop" });
  } catch (e) {}
}

Api.sendMessage({
  chat_id: (typeof chat !== "undefined" && chat && chat.chatid) ? chat.chatid : user.telegramid,
  text: msg.trim(),
  parse_mode: "HTML",
  reply_markup: { keyboard: keyb, resize_keyboard: true }
});
