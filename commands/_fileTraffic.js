/*CMD
  command: /fileTraffic
  help: 
  need_reply: false
  auto_retry_time: 
  folder: 
  answer: 
  keyboard: 
  aliases: 
  group: 
CMD*/

if (!params) return;

function escapeHtml(str) {
  if (!str) return "";
  return str.toString()
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

var isAdmin = (user.telegramid == 8710308658 || user.telegramid == "8710308658") || (user.telegramid == Bot.getProperty("admin_id")) || user.is_admin;

if (!isAdmin) {
  Api.sendMessage({
    chat_id: (typeof chat !== "undefined" && chat && chat.chatid) ? chat.chatid : (typeof user !== "undefined" && user && user.telegramid ? user.telegramid : null),
    text: "🚫 <b>Access Denied:</b> Only administrators can view download tracking.",
    parse_mode: "HTML"
  });
  return;
}

var uniqueId = params.trim();
var file = Bot.getProperty("file_" + uniqueId) || Bot.getProperty(user.telegramid + "" + uniqueId);
var isBatch = false;
var batchObj = null;
if (!file && uniqueId.indexOf("batch_") === 0) {
  batchObj = Bot.getProperty("batch_" + uniqueId);
  isBatch = !!batchObj;
}
var traffic = Bot.getProperty("traffic_" + uniqueId, { count: 0, downloaders: [] });

var fileName = file ? (file.fileName || "File " + uniqueId) : (batchObj ? ("Bulk Upload (" + (batchObj.count || batchObj.fileIds.length) + " files)") : ("Item " + uniqueId));

// Deduplicate downloaders to ensure every user ID appears exactly once
var rawDownloaders = traffic.downloaders || [];
var uniqueDownloaders = [];
var seenUsers = {};

for (var k = 0; k < rawDownloaders.length; k++) {
  var dEntry = rawDownloaders[k];
  if (dEntry && dEntry.id && !seenUsers[dEntry.id]) {
    seenUsers[dEntry.id] = true;
    uniqueDownloaders.push(dEntry);
  }
}

// Auto-clean database if older repeated entries existed
if (rawDownloaders.length !== uniqueDownloaders.length) {
  traffic.downloaders = uniqueDownloaders;
  traffic.count = uniqueDownloaders.length;
  try {
    Bot.setProperty("traffic_" + uniqueId, traffic, "json");
  } catch (e) {}
}

var downloaders = uniqueDownloaders;
var totalDownloads = downloaders.length;

// Cross-reference with allBotUsers to see who has NOT downloaded
var allUsers = Bot.getProperty("allBotUsers", []);
if (!Array.isArray(allUsers)) allUsers = [];

var downloadedMap = {};
for (var d = 0; d < downloaders.length; d++) {
  if (downloaders[d] && downloaders[d].id) {
    downloadedMap[downloaders[d].id] = true;
  }
}

var notDownloadedCount = 0;
for (var u = 0; u < allUsers.length; u++) {
  if (!downloadedMap[allUsers[u]]) {
    notDownloadedCount++;
  }
}

var txt = "📊 <b>File Download Traffic & Tracking Report</b>\n" +
  "<code>———————————————————————</code>\n" +
  "📦 <b>File:</b> <code>" + escapeHtml(fileName) + "</code>\n" +
  "👥 <b>Total Bot Users:</b> <b>" + allUsers.length + " users</b>\n" +
  "✅ <b>Downloaded:</b> <b>" + totalDownloads + " users</b>\n" +
  "⏳ <b>Not Downloaded Yet:</b> <b>" + notDownloadedCount + " users</b>\n\n";

if (downloaders.length === 0) {
  txt += "<i>No one has downloaded this file yet.</i>\n\nShare your Unique Link to get downloads!";
} else {
  txt += "<b>✅ Users Who Downloaded (" + totalDownloads + "):</b>\n";
  var start = Math.max(0, downloaders.length - 30);
  for (var i = downloaders.length - 1; i >= start; i--) {
    var d = downloaders[i];
    var uName = d.username ? ("@" + d.username) : (d.name || "User");
    txt += "• <b>" + escapeHtml(uName) + "</b>\n";
    txt += "  └ ID: <code>#" + d.id + "</code> | 📅 <i>" + escapeHtml(d.date || "N/A") + "</i>\n";
  }
}

var backKey = [
  [{ text: "❌ View Not Downloaded Users (" + notDownloadedCount + ")", callback_data: "/fileNotDl " + uniqueId, style: "primary" }],
  [{ text: isBatch ? "⬅️ Back to Batch" : "⬅️ Back to File", callback_data: isBatch ? ("/batchinfo " + uniqueId) : ("/fileinfo " + uniqueId), style: "primary" }],
  [{ text: "📂 Back to My Files", callback_data: "/myfiles 1", style: "primary" }]
];

if (request.data) {
  Api.editMessageText({
    message_id: request.message.message_id,
    text: txt,
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: backKey }
  });
} else {
  Api.sendMessage({
    chat_id: (typeof chat !== "undefined" && chat && chat.chatid) ? chat.chatid : (typeof user !== "undefined" && user && user.telegramid ? user.telegramid : null),
  text: txt,
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: backKey }
  });
}
