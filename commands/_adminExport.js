/*CMD
  command: /adminExport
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

var allUsers = Bot.getProperty("allBotUsers", []);
var uploads = Bot.getProperty("uploads", []);
var logs = Bot.getProperty("downloadLogs", []);

var userRows = ["User_ID,First_Name,Last_Name,Username,Joined_At,Total_User_Uploads"];
for (var i = 0; i < allUsers.length; i++) {
  var uid = allUsers[i];
  var uInfo = Bot.getProperty("userInfo_" + uid, { first_name: "", last_name: "", username: "", joined_at: "" });
  var userUploads = uploads.filter(function(u) { return u.userId == uid && u.status === "successful"; }).length;

  userRows.push([
    uid,
    '"' + (uInfo.first_name || "").replace(/"/g, '""') + '"',
    '"' + (uInfo.last_name || "").replace(/"/g, '""') + '"',
    '"' + (uInfo.username || "") + '"',
    '"' + (uInfo.joined_at || "") + '"',
    userUploads
  ].join(","));
}

var fileRows = ["File_Unique_ID,File_Name,File_Type,File_Size,Owner_ID,Status,Unique_Users,Total_Downloads,Uploaded_At"];
for (var j = 0; j < uploads.length; j++) {
  var up = uploads[j];
  var fk = up.uniqueKey || up.fileUniqueId;
  var tr = Bot.getProperty("traffic_" + fk, { count: 0, uniqueCount: 0, totalDownloads: 0 });
  var uC = (typeof tr.uniqueCount === "number") ? tr.uniqueCount : (tr.count || 0);
  var tC = (typeof tr.totalDownloads === "number") ? tr.totalDownloads : uC;
  fileRows.push([
    fk,
    '"' + (up.fileName || "").replace(/"/g, '""') + '"',
    '"' + (up.fileType || "document") + '"',
    '"' + (up.fileSize || "N/A") + '"',
    up.userId || "N/A",
    up.status || "successful",
    uC,
    tC,
    '"' + (up.timestamp || "") + '"'
  ].join(","));
}

var csvContent = "=== 1. BOT USERS EXPORT ===\n" + userRows.join("\n") + "\n\n=== 2. UPLOADS & TRAFFIC EXPORT ===\n" + fileRows.join("\n");

var keyb = [
  [{ text: "⬅️ Back to Admin Panel", callback_data: "/admin", style: "primary" }]
];

var preview = "📑 <b>Complete Database CSV Export</b>\n" +
  "<code>———————————————————————</code>\n" +
  "• Users Exported: <b>" + allUsers.length + "</b>\n" +
  "• Upload Records: <b>" + uploads.length + "</b>\n" +
  "• Download Logs: <b>" + logs.length + "</b>\n\n" +
  "<pre>" + escapeHtml(csvContent.slice(0, 3500)) + "</pre>";

if (request.data) {
  Api.editMessageText({
    message_id: request.message.message_id,
    text: preview,
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: keyb }
  });
} else {
  Api.sendMessage({
    chat_id: (typeof chat !== "undefined" && chat && chat.chatid) ? chat.chatid : (typeof user !== "undefined" && user && user.telegramid ? user.telegramid : null),
  text: preview,
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: keyb }
  });
}
