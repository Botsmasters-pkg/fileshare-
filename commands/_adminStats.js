/*CMD
  command: /adminStats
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

var allUsers = Bot.getProperty("allBotUsers", []);
if (!Array.isArray(allUsers)) allUsers = [];

var uploads = Bot.getProperty("uploads", []);
if (!Array.isArray(uploads)) uploads = [];

var downloadLogs = Bot.getProperty("downloadLogs", []);
if (!Array.isArray(downloadLogs)) downloadLogs = [];

var forceChannels = Bot.getProperty("forceChannels", []);
if (!Array.isArray(forceChannels)) forceChannels = [];

var postChannels = Bot.getProperty("postChannels", []);
if (!Array.isArray(postChannels)) postChannels = [];

var activeFcCount = 0;
for (var f = 0; f < forceChannels.length; f++) {
  if (forceChannels[f] && forceChannels[f].enabled !== false) activeFcCount++;
}
var activePcCount = 0;
for (var p = 0; p < postChannels.length; p++) {
  if (postChannels[p] && postChannels[p].enabled !== false) activePcCount++;
}

// Compute live unique downloads & total download activities across files
var computedUniqueDl = 0;
var computedTotalDl = 0;
for (var i = 0; i < uploads.length; i++) {
  var up = uploads[i];
  if (!up || up.status === "deleted") continue;
  var fKey = up.uniqueKey || up.fileUniqueId;
  var tr = Bot.getProperty("traffic_" + fKey, { count: 0, uniqueCount: 0, totalDownloads: 0 });
  var uC = (typeof tr.uniqueCount === "number") ? tr.uniqueCount : (tr.count || 0);
  var tC = (typeof tr.totalDownloads === "number") ? tr.totalDownloads : uC;
  computedUniqueDl += uC;
  computedTotalDl += tC;
}

var totalRegisteredUsers = Math.max(allUsers.length, Bot.getProperty("total_users_count", 0) || 0);
var totalUploadedFiles = Math.max(uploads.length, Bot.getProperty("total_successful_uploads", 0) || 0);
var totalUniqueDownloads = Math.max(computedUniqueDl, Bot.getProperty("total_unique_downloads_count", 0) || 0);
var totalDownloadActivities = Math.max(computedTotalDl, Bot.getProperty("total_downloads_count", 0) || 0, downloadLogs.length);
var totalBroadcasts = Bot.getProperty("total_broadcasts_count", 0) || 0;

var msg = "📈 <b>Bot Statistics</b>\n" +
  "<code>———————————————————————</code>\n\n" +
  "👥 <b>Total Registered Users:</b> <b>" + totalRegisteredUsers + "</b>\n" +
  "📂 <b>Total Uploaded Files:</b> <b>" + totalUploadedFiles + "</b>\n" +
  "👤 <b>Total Unique Downloads:</b> <b>" + totalUniqueDownloads + "</b>\n" +
  "📥 <b>Total Download Activities:</b> <b>" + totalDownloadActivities + "</b>\n" +
  "📋 <b>Total Force Join Channels:</b> <b>" + forceChannels.length + "</b> (Enabled: " + activeFcCount + ")\n" +
  "📡 <b>Total Post Channels:</b> <b>" + postChannels.length + "</b> (Enabled: " + activePcCount + ")\n" +
  "📢 <b>Total Broadcasts:</b> <b>" + totalBroadcasts + "</b>\n\n" +
  "<i>Statistics are updated in real time from database records.</i>";

var keyb = [
  [{ text: "🔄 Refresh Statistics", callback_data: "/adminStats", style: "primary" }],
  [{ text: "⬅️ Back to Admin Panel", callback_data: "/admin", style: "primary" }]
];

if (request && request.data && request.message) {
  try {
    Api.editMessageText({
      message_id: request.message.message_id,
      text: msg,
      parse_mode: "HTML",
      reply_markup: { inline_keyboard: keyb }
    });
    return;
  } catch (e) {}
}

Api.sendMessage({
  chat_id: user.telegramid,
  text: msg,
  parse_mode: "HTML",
  reply_markup: { inline_keyboard: keyb }
});
