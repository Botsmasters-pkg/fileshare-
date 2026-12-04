/*CMD
  command: 🗂 My Files
  help: 
  need_reply: false
  auto_retry_time: 
  folder: 
  answer: 
  keyboard: 
  aliases: /myfiles, 📂 my files, my files
  group: 
CMD*/

function escapeHtml(str) {
  if (!str) return "";
  return str.toString()
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

var isAdmin = (user.telegramid == 8805712913 || user.telegramid == "8805712913") || (user.telegramid == Bot.getProperty("admin_id")) || user.is_admin;
var chatId = (typeof chat !== "undefined" && chat && chat.chatid) ? chat.chatid : (typeof user !== "undefined" && user && user.telegramid ? user.telegramid : null);

if (!isAdmin) {
  Api.sendMessage({
    chat_id: chatId,
    text: "🚫 <b>Access Denied:</b> Only administrators can view and manage stored files.",
    parse_mode: "HTML"
  });
  return;
}

var userFiles = Bot.getProperty("userFiles_" + user.telegramid, []);
if (!userFiles || userFiles.length === 0) {
  userFiles = Bot.getProperty("uploads", []) || [];
}
if (!userFiles || userFiles.length === 0) {
  var uList = User.getProperty("userFileList", []);
  if (uList && uList.length > 0) {
    userFiles = [];
    var botU = (Bot.getProperty("bot_username") || "bot").replace("@", "");
    for (var u = 0; u < uList.length; u++) {
      var itemKey = uList[u].file_unique_id || uList[u].uniqueKey || uList[u].fileUniqueId;
      var fileObj = Bot.getProperty("file_" + itemKey) || Bot.getProperty(user.telegramid + "" + itemKey) || {
        fileName: uList[u].file_name || "File",
        fileType: uList[u].file_type || "document",
        fileSize: "N/A",
        uniqueKey: itemKey,
        fileUniqueId: itemKey,
        userId: user.telegramid,
        status: "successful",
        uniqueLink: uList[u].uniqueLink || ("https://t.me/" + botU + "?start=" + itemKey)
      };
      userFiles.push(fileObj);
    }
  }
}

// Show successful uploads
var myFiles = [];
for (var k = 0; k < userFiles.length; k++) {
  if (userFiles[k].status === "successful") {
    myFiles.push(userFiles[k]);
  }
}

if (!myFiles || myFiles.length === 0) {
  var emptyMsg = "📂 <b>My Files Dashboard</b>\n<code>———————————————————————</code>\n\n" +
    "You haven't uploaded any files yet.\n\n" +
    "👉 Tap <b>📤 Upload File</b> or send any file directly to generate a Unique Sharing Link.";

  var emptyKey = [
    [{ text: "📤 Upload File", callback_data: "📝 Upload Files", style: "primary" }],
    [{ text: "⬅️ Back to Admin Panel", callback_data: "/admin", style: "primary" }]
  ];

  if (request && request.data && request.message) {
    try {
      Api.editMessageText({
        chat_id: chatId,
        message_id: request.message.message_id,
        text: emptyMsg,
        parse_mode: "HTML",
        reply_markup: { inline_keyboard: emptyKey }
      });
      return;
    } catch (e) {}
  }
  Api.sendMessage({
    chat_id: chatId,
    text: emptyMsg,
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: emptyKey }
  });
  return;
}

// Pagination Logic (5 files per page)
var pageSize = 5;
var totalPages = Math.max(1, Math.ceil(myFiles.length / pageSize));
var page = 1;
if (params) {
  var parsed = parseInt(params.trim());
  if (!isNaN(parsed) && parsed >= 1) {
    page = parsed;
  }
}
if (page > totalPages) page = totalPages;

var startIndex = (page - 1) * pageSize;
var pageFiles = myFiles.slice(startIndex, startIndex + pageSize);

var txt = "<b>📂 My Files</b> (Total: " + myFiles.length + " | Page " + page + "/" + totalPages + ")\n" +
  "<code>———————————————————————</code>\n\n";

var inlkey = [];

for (var i = 0; i < pageFiles.length; i++) {
  var file = pageFiles[i];
  var globalIndex = startIndex + i + 1;
  var itemKey = file.uniqueKey || file.fileUniqueId;
  var activeBotUser = (Bot.getProperty("bot_username") || (bot && bot.username) || "").replace("@", "");
  var displayLink = activeBotUser ? ("https://t.me/" + activeBotUser + "?start=" + itemKey) : (file.uniqueLink || "");
  var traffic = Bot.getProperty("traffic_" + itemKey, { count: 0, uniqueCount: 0, totalDownloads: 0 });
  var uCount = (typeof traffic.uniqueCount === "number") ? traffic.uniqueCount : (traffic.count || 0);
  var tCount = (typeof traffic.totalDownloads === "number") ? traffic.totalDownloads : uCount;
  var fType = (file.fileType || "document").toUpperCase();
  var uDate = file.timestamp ? file.timestamp.slice(0, 10) : "N/A";

  txt += "<b>" + globalIndex + ". " + escapeHtml(file.fileName) + "</b>\n";
  txt += "• Type: <code>" + escapeHtml(fType) + "</code> | Size: <code>" + escapeHtml(file.fileSize || "N/A") + "</code> | Date: <i>" + escapeHtml(uDate) + "</i>\n";
  txt += "• Unique Users: <b>" + uCount + "</b> | Total Downloads: <b>" + tCount + "</b>\n";
  txt += "• Link: <code>" + escapeHtml(displayLink) + "</code>\n\n";

  var shortName = file.fileName.length > 16 ? (file.fileName.slice(0, 16) + "...") : file.fileName;
  inlkey.push([
    { text: "📄 Details #" + globalIndex + ": " + shortName, callback_data: "/fileinfo " + itemKey, style: "primary" },
    { text: "📊 History (" + tCount + ")", callback_data: "/fileTraffic " + itemKey, style: "primary" }
  ]);
}

// Pagination Navigation Buttons (Prev / Next)
if (totalPages > 1) {
  var navRow = [];
  if (page > 1) {
    navRow.push({ text: "⬅️ Prev", callback_data: "/myfiles " + (page - 1), style: "primary" });
  }
  navRow.push({ text: "📄 " + page + "/" + totalPages, callback_data: "/myfiles " + page, style: "primary" });
  if (page < totalPages) {
    navRow.push({ text: "Next ➡️", callback_data: "/myfiles " + (page + 1), style: "primary" });
  }
  inlkey.push(navRow);
}

inlkey.push([
  { text: "📤 Upload File", callback_data: "📝 Upload Files", style: "primary" },
  { text: "⬅️ Admin Panel", callback_data: "/admin", style: "primary" }
]);

if (request && request.data && request.message) {
  try {
    Api.editMessageText({
      chat_id: chatId,
      message_id: request.message.message_id,
      text: txt,
      parse_mode: "HTML",
      reply_markup: { inline_keyboard: inlkey }
    });
    return;
  } catch (e) {}
}

Api.sendMessage({
  chat_id: chatId,
  text: txt,
  parse_mode: "HTML",
  reply_markup: { inline_keyboard: inlkey }
});
