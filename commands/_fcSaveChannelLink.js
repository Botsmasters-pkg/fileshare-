/*CMD
  command: /fcSaveChannelLink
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

var text = "";
if (params && params.trim() !== "") {
  text = params.trim();
} else if (request && request.message && request.message.text) {
  text = request.message.text.trim();
} else {
  text = Bot.getProperty("temp_last_text_" + user.telegramid, "");
}
text = text.replace(/^\/fcSaveChannelLink\s*/i, "").trim();

if (!text) return;

if (text === "/cancel" || text === "❌ Cancel" || text === "Cancel" || text.toLowerCase() === "cancel") {
  Bot.setProperty("admin_state_" + user.telegramid, "", "string");
  Bot.setProperty("temp_last_text_" + user.telegramid, "", "string");
  Bot.setProperty("temp_fc_id_" + user.telegramid, "", "string");
  Bot.setProperty("temp_fc_name_" + user.telegramid, "", "string");
  Bot.setProperty("temp_fc_link_" + user.telegramid, "", "string");
  Bot.setProperty("temp_fc_type_" + user.telegramid, "", "string");
  Bot.sendMessage("❌ Operation cancelled.");
  Bot.runCommand("/adminForceChannel");
  return;
}

var id = Bot.getProperty("temp_fc_id_" + user.telegramid, "");
var name = Bot.getProperty("temp_fc_name_" + user.telegramid, id);
var type = Bot.getProperty("temp_fc_type_" + user.telegramid, "public");

if (!id || id.indexOf("/fc") === 0) {
  Bot.setProperty("admin_state_" + user.telegramid, "", "string");
  Bot.sendMessage("⚠️ Channel reference was missing. Please start again.");
  Bot.runCommand("/adminForceChannel");
  return;
}

var isLink = (text.indexOf("t.me/") !== -1 || text.indexOf("telegram.me/") !== -1 || text.indexOf("http://") === 0 || text.indexOf("https://") === 0);
if (!isLink || text.indexOf("/") === 0 || text.match(/^-?100\d+$/) || text.match(/^-\d+$/)) {
  Api.sendMessage({
    chat_id: user.telegramid,
    text: "⚠️ <b>Invalid Join URL!</b>\n\nPlease send a valid Telegram Join URL (e.g. <code>https://t.me/example</code> or <code>https://t.me/+xxxxx</code>).",
    parse_mode: "HTML",
    reply_markup: { keyboard: [[{ text: "❌ Cancel", style: "danger" }]], resize_keyboard: true }
  });
  return;
}

var link = text.trim();
if (link.indexOf("http") !== 0) {
  link = "https://" + link.replace(/^\/+/, "");
}

// Clear admin states
Bot.setProperty("admin_state_" + user.telegramid, "", "string");
Bot.setProperty("temp_fc_id_" + user.telegramid, "", "string");
Bot.setProperty("temp_fc_name_" + user.telegramid, "", "string");
Bot.setProperty("temp_fc_type_" + user.telegramid, "", "string");
Bot.setProperty("temp_fc_link_" + user.telegramid, "", "string");
Bot.setProperty("temp_last_text_" + user.telegramid, "", "string");

var forceChannels = Bot.getProperty("forceChannels", []);
if (!Array.isArray(forceChannels)) forceChannels = [];

var nowMs = Date.now();
var nowIso = new Date().toISOString();

var cleaned = [];
var updatedExisting = false;
for (var k = 0; k < forceChannels.length; k++) {
  var item = forceChannels[k];
  if (item && item.id && item.id.indexOf("/fc") === -1 && (!item.link || item.link.indexOf("/fc") === -1)) {
    if (item.id.toString().toLowerCase() === id.toString().toLowerCase()) {
      item.name = name || item.name || id;
      item.type = type;
      item.link = link;
      item.enabled = true;
      item.expired = false;
      item.addedAt = nowMs;
      item.addedTime = nowIso;
      updatedExisting = true;
    }
    cleaned.push(item);
  }
}

if (!updatedExisting) {
  cleaned.push({
    id: id,
    name: name || id,
    type: type,
    link: link,
    addedAt: nowMs,
    addedTime: nowIso,
    expiryTime: 0,
    configuredMinutes: 0,
    expired: false,
    enabled: true
  });
}
Bot.setProperty("forceChannels", cleaned, "json");

// Log Add action
try {
  var logs = Bot.getProperty("forceChannelLogs", []);
  if (!Array.isArray(logs)) logs = [];
  logs.unshift({
    adminId: user.telegramid,
    channelId: id,
    channelName: name || id,
    channelType: type,
    action: "add",
    timestamp: nowIso
  });
  if (logs.length > 100) logs = logs.slice(0, 100);
  Bot.setProperty("forceChannelLogs", logs, "json");

  var logCh = Bot.getProperty("storageChannel", "-1004304151228");
  var typeLabel = (type === "request") ? "Join Request" : (type === "private" ? "Private" : "Public");
  if (logCh) {
    Api.sendMessage({
      chat_id: logCh,
      text: "📢 <b>Force Channel Log: ADD</b>\n" +
        "<code>———————————————————————</code>\n" +
        "• <b>Admin ID:</b> <code>" + user.telegramid + "</code>\n" +
        "• <b>Channel Name:</b> " + escapeHtml(name || id) + "\n" +
        "• <b>Channel ID:</b> <code>" + escapeHtml(id) + "</code>\n" +
        "• <b>Type:</b> <code>" + typeLabel + "</code>\n" +
        "• <b>Link:</b> " + escapeHtml(link) + "\n" +
        "• <b>Time:</b> <i>" + nowIso + "</i>",
      parse_mode: "HTML",
      on_error: "/noop"
    });
  }
} catch (e) {}

Api.sendMessage({
  chat_id: user.telegramid,
  text: "✅ Force Join channel added successfully.",
  parse_mode: "HTML"
});

Bot.runCommand("/adminForceChannel");
