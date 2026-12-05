/*CMD
  command: /fcToggle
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
    text: "⚠️ <b>Channel not found!</b>\n\nSelect a channel button or send an exact Channel Chat ID.",
    parse_mode: "HTML"
  });
  return;
}

var ch = forceChannels[idx];
var wasEnabled = (ch.enabled !== false);
ch.enabled = !wasEnabled;
Bot.setProperty("forceChannels", forceChannels, "json");
Bot.setProperty("admin_state_" + user.telegramid, "", "string");

var actionName = ch.enabled ? "enable" : "disable";
var chName = ch.name || ch.id;
var chType = ch.type || "public";

// Log Enable/Disable action
try {
  var nowIso = new Date().toISOString();
  var logs = Bot.getProperty("forceChannelLogs", []);
  if (!Array.isArray(logs)) logs = [];
  logs.unshift({
    adminId: user.telegramid,
    channelId: ch.id,
    channelName: chName,
    channelType: chType,
    action: actionName,
    timestamp: nowIso
  });
  if (logs.length > 100) logs = logs.slice(0, 100);
  Bot.setProperty("forceChannelLogs", logs, "json");

  var logCh = Bot.getProperty("storageChannel", "-1004304151228");
  var typeLabel = (chType === "request") ? "Join Request" : (chType === "private" ? "Private" : "Public");
  if (logCh) {
    Api.sendMessage({
      chat_id: logCh,
      text: "📢 <b>Force Channel Log: " + actionName.toUpperCase() + "</b>\n" +
        "<code>———————————————————————</code>\n" +
        "• <b>Admin ID:</b> <code>" + user.telegramid + "</code>\n" +
        "• <b>Channel Name:</b> " + escapeHtml(chName) + "\n" +
        "• <b>Channel ID:</b> <code>" + escapeHtml(ch.id) + "</code>\n" +
        "• <b>Type:</b> <code>" + typeLabel + "</code>\n" +
        "• <b>Time:</b> <i>" + nowIso + "</i>",
      parse_mode: "HTML",
      on_error: "/noop"
    });
  }
} catch (e) {}

var statusText = wasEnabled
  ? ("✅ " + escapeHtml(chName) + " → 🚫 <b>Disabled</b>")
  : ("🚫 " + escapeHtml(chName) + " → ✅ <b>Enabled</b>");

Api.sendMessage({
  chat_id: user.telegramid,
  text: statusText,
  parse_mode: "HTML"
});

Bot.runCommand("/adminForceChannel");
