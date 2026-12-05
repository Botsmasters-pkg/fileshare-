/*CMD
  command: /fcRemoveConfirm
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

Bot.setProperty("admin_state_" + user.telegramid, "", "string");
Bot.setProperty("temp_fc_remove_idx_" + user.telegramid, "", "string");

var idx = parseInt((params || "").trim());
var forceChannels = Bot.getProperty("forceChannels", []);
if (!Array.isArray(forceChannels) || isNaN(idx) || !forceChannels[idx]) {
  Bot.sendMessage("⚠️ Channel not found.");
  Bot.runCommand("/adminForceChannel");
  return;
}

var removed = forceChannels[idx];
var removedId = removed.id || "Unknown";
var removedName = removed.name || removedId;
var removedType = removed.type || "public";

forceChannels.splice(idx, 1);
Bot.setProperty("forceChannels", forceChannels, "json");

// Log Remove action
try {
  var nowIso = new Date().toISOString();
  var logs = Bot.getProperty("forceChannelLogs", []);
  if (!Array.isArray(logs)) logs = [];
  logs.unshift({
    adminId: user.telegramid,
    channelId: removedId,
    channelName: removedName,
    channelType: removedType,
    action: "remove",
    timestamp: nowIso
  });
  if (logs.length > 100) logs = logs.slice(0, 100);
  Bot.setProperty("forceChannelLogs", logs, "json");

  var logCh = Bot.getProperty("storageChannel", "-1004304151228");
  var typeLabel = (removedType === "request") ? "Join Request" : (removedType === "private" ? "Private" : "Public");
  if (logCh) {
    Api.sendMessage({
      chat_id: logCh,
      text: "📢 <b>Force Channel Log: REMOVE</b>\n" +
        "<code>———————————————————————</code>\n" +
        "• <b>Admin ID:</b> <code>" + user.telegramid + "</code>\n" +
        "• <b>Channel Name:</b> " + escapeHtml(removedName) + "\n" +
        "• <b>Channel ID:</b> <code>" + escapeHtml(removedId) + "</code>\n" +
        "• <b>Type:</b> <code>" + typeLabel + "</code>\n" +
        "• <b>Time:</b> <i>" + nowIso + "</i>",
      parse_mode: "HTML",
      on_error: "/noop"
    });
  }
} catch (e) {}

Api.sendMessage({
  chat_id: user.telegramid,
  text: "✅ Force Join channel removed successfully.",
  parse_mode: "HTML"
});

Bot.runCommand("/adminForceChannel");
