/*CMD
  command: /fcRemovePrompt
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

var rawInput = (params || "").trim();
if (!rawInput) return;

var forceChannels = Bot.getProperty("forceChannels", []);
if (!Array.isArray(forceChannels) || forceChannels.length === 0) {
  Bot.setProperty("admin_state_" + user.telegramid, "", "string");
  Bot.sendMessage("⚠️ No channels configured.");
  Bot.runCommand("/adminForceChannel");
  return;
}

var idx = -1;
var numPrefixMatch = rawInput.match(/^(\d+)\.\s*/);
if (numPrefixMatch) {
  idx = parseInt(numPrefixMatch[1]) - 1;
} else if (rawInput.match(/^\d+$/) && parseInt(rawInput) >= 0 && parseInt(rawInput) < forceChannels.length) {
  idx = parseInt(rawInput);
} else {
  var lowIn = rawInput.toLowerCase();
  var normId = lowIn;
  if (rawInput.match(/^\d{7,}$/)) normId = "-100" + rawInput.replace(/^100/, "");
  for (var i = 0; i < forceChannels.length; i++) {
    var chItem = forceChannels[i];
    if (!chItem) continue;
    var cid = (chItem.id || "").toString().toLowerCase();
    var cname = (chItem.name || "").toString().toLowerCase();
    if (cid === lowIn || cid === normId || cname === lowIn) {
      idx = i;
      break;
    }
  }
}

if (idx < 0 || !forceChannels[idx]) {
  Api.sendMessage({
    chat_id: user.telegramid,
    text: "⚠️ <b>Channel not found!</b>\n\nPlease select one of the buttons or send an exact Channel Chat ID from the list.",
    parse_mode: "HTML"
  });
  return;
}

var ch = forceChannels[idx];
var typeLabel = (ch.type === "request") ? "Join Request" : (ch.type === "private" ? "Private" : "Public");

Bot.setProperty("admin_state_" + user.telegramid, "waiting_fc_remove_confirm", "string");
Bot.setProperty("temp_fc_remove_idx_" + user.telegramid, idx.toString(), "string");

var msg = "⚠️ <b>Confirm Channel Removal</b>\n" +
  "<code>———————————————————————</code>\n\n" +
  "Are you sure you want to remove this channel?\n\n" +
  "• <b>Channel Name:</b> " + escapeHtml(ch.name || ch.id) + "\n" +
  "• <b>Type:</b> " + typeLabel + "\n" +
  "• <b>ID:</b> <code>" + escapeHtml(ch.id) + "</code>\n" +
  "• <b>Link:</b> " + escapeHtml(ch.link || "N/A");

var confirmReplyKeyboard = [
  [
    { text: "Confirm Remove", style: "success" },
    { text: "Cancel", style: "danger" }
  ]
];

Api.sendMessage({
  chat_id: (typeof chat !== "undefined" && chat && chat.chatid) ? chat.chatid : user.telegramid,
  text: msg,
  parse_mode: "HTML",
  reply_markup: { keyboard: confirmReplyKeyboard, resize_keyboard: true }
});
