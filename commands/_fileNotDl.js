/*CMD
  command: /fileNotDl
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

var downloaders = traffic.downloaders || [];
var downloadedMap = {};
for (var d = 0; d < downloaders.length; d++) {
  if (downloaders[d] && downloaders[d].id) {
    downloadedMap[downloaders[d].id] = true;
  }
}

var allUsers = Bot.getProperty("allBotUsers", []);
if (!Array.isArray(allUsers)) allUsers = [];

var notDownloadedList = [];
for (var u = 0; u < allUsers.length; u++) {
  var bUid = allUsers[u];
  if (!downloadedMap[bUid]) {
    var uInfo = Bot.getProperty("userInfo_" + bUid) || {};
    notDownloadedList.push({
      id: bUid,
      name: uInfo.full_name || uInfo.first_name || ("User #" + bUid),
      username: uInfo.username || "",
      joined: uInfo.joined_at ? uInfo.joined_at.slice(0, 10) : ""
    });
  }
}

var txt = "⏳ <b>Users Who Have NOT Downloaded Yet</b>\n" +
  "<code>———————————————————————</code>\n" +
  "📦 <b>File:</b> <code>" + escapeHtml(fileName) + "</code>\n" +
  "👥 <b>Total Bot Users:</b> <b>" + allUsers.length + " users</b>\n" +
  "✅ <b>Downloaded:</b> <b>" + downloaders.length + " users</b>\n" +
  "❌ <b>Not Downloaded Yet:</b> <b>" + notDownloadedList.length + " users</b>\n\n";

if (notDownloadedList.length === 0) {
  txt += "🎉 <i>All registered bot users have downloaded this file!</i>";
} else {
  txt += "<b>❌ Pending Users (Who haven't downloaded):</b>\n";
  var showCount = Math.min(30, notDownloadedList.length);
  for (var i = 0; i < showCount; i++) {
    var nu = notDownloadedList[i];
    var displayName = nu.username ? ("@" + nu.username.replace("@", "")) : nu.name;
    txt += "• <b>" + escapeHtml(displayName) + "</b>\n";
    txt += "  └ ID: <code>#" + nu.id + "</code>" + (nu.joined ? (" | 📅 <i>Joined: " + escapeHtml(nu.joined) + "</i>") : "") + "\n";
  }
  if (notDownloadedList.length > 30) {
    txt += "\n<i>...and " + (notDownloadedList.length - 30) + " more users.</i>";
  }
}

var navKey = [
  [{ text: "✅ View Downloaded Users (" + downloaders.length + ")", callback_data: "/fileTraffic " + uniqueId, style: "primary" }],
  [{ text: isBatch ? "⬅️ Back to Batch" : "⬅️ Back to File", callback_data: isBatch ? ("/batchinfo " + uniqueId) : ("/fileinfo " + uniqueId), style: "primary" }],
  [{ text: "📂 Back to My Files", callback_data: "/myfiles 1", style: "primary" }]
];

if (request.data) {
  Api.editMessageText({
    message_id: request.message.message_id,
    text: txt,
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: navKey }
  });
} else {
  Api.sendMessage({
    chat_id: (typeof chat !== "undefined" && chat && chat.chatid) ? chat.chatid : (typeof user !== "undefined" && user && user.telegramid ? user.telegramid : null),
    text: txt,
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: navKey }
  });
}
