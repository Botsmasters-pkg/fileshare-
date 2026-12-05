/*CMD
  command: /fcToggleMenu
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

var forceChannels = Bot.getProperty("forceChannels", []);
if (!Array.isArray(forceChannels) || forceChannels.length === 0) {
  Bot.setProperty("admin_state_" + user.telegramid, "", "string");
  Bot.sendMessage("⚠️ No Force Join channels configured.");
  Bot.runCommand("/adminForceChannel");
  return;
}

Bot.setProperty("admin_state_" + user.telegramid, "waiting_fc_toggle", "string");

var msg = "🔁 <b>ENABLE / DISABLE CHANNEL</b>\n" +
  "<code>———————————————————————</code>\n\n" +
  "Select a channel below (or send its Chat ID) to toggle its status:\n\n";

var keyb = [];
var row = [];
for (var i = 0; i < forceChannels.length; i++) {
  var ch = forceChannels[i];
  var isEnabled = (ch.enabled !== false);
  var badge = isEnabled ? "✅" : "🚫";
  var chName = ch.name || ch.id;
  var typeLabel = (ch.type === "request") ? "Join Request" : (ch.type === "private" ? "Private" : "Public");

  msg += (i + 1) + ". " + badge + " <b>" + escapeHtml(chName) + "</b> (" + typeLabel + ")\n" +
    "   ID: <code>" + escapeHtml(ch.id) + "</code>\n\n";

  row.push({
    text: (i + 1) + ". " + badge + " " + chName.slice(0, 16),
    style: "primary"
  });
  if (row.length === 2) {
    keyb.push(row);
    row = [];
  }
}
if (row.length > 0) keyb.push(row);
keyb.push([{ text: "❌ Cancel", style: "danger" }]);

Api.sendMessage({
  chat_id: (typeof chat !== "undefined" && chat && chat.chatid) ? chat.chatid : user.telegramid,
  text: msg.trim(),
  parse_mode: "HTML",
  reply_markup: { keyboard: keyb, resize_keyboard: true }
});
