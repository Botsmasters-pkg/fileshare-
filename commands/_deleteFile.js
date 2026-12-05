/*CMD
  command: /deleteFile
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

var isAdmin = (user.telegramid == 8710308658 || user.telegramid == "8710308658") || (user.telegramid == Bot.getProperty("admin_id")) || user.is_admin;
if (!isAdmin) {
  Api.sendMessage({
    chat_id: (typeof chat !== "undefined" && chat && chat.chatid) ? chat.chatid : (typeof user !== "undefined" && user && user.telegramid ? user.telegramid : null),
    text: "🚫 <b>Access Denied:</b> Only administrators can delete files.",
    parse_mode: "HTML"
  });
  return;
}

if (request.data) {
  try {
    Api.deleteMessage({
      chat_id: request.message.chat.id,
      message_id: request.message.message_id,
      on_error: "/noop"
    });
  } catch (e) {}
}

var uniqueId = params.trim();
var targetFileRec = Bot.getProperty("file_" + uniqueId) || Bot.getProperty(user.telegramid + "" + uniqueId);
var userFiles = Bot.getProperty("userFiles_" + user.telegramid, []);
var filtered = [];
var found = false;

for (var i = 0; i < userFiles.length; i++) {
  var item = userFiles[i];
  if (item.fileUniqueId === uniqueId || item.uniqueKey === uniqueId || item.file_unique_id === uniqueId) {
    found = true;
  } else {
    filtered.push(item);
  }
}

try {
  Bot.setProperty("userFiles_" + user.telegramid, filtered, "json");
} catch (e) {}

// Also remove from global uploads list so Admin stats & My Files stay consistent
var allUploads = Bot.getProperty("uploads", []);
if (Array.isArray(allUploads)) {
  var filteredUploads = [];
  for (var uIdx = 0; uIdx < allUploads.length; uIdx++) {
    var uItem = allUploads[uIdx];
    if (uItem && (uItem.fileUniqueId === uniqueId || uItem.uniqueKey === uniqueId || uItem.file_unique_id === uniqueId)) {
      found = true;
    } else if (uItem) {
      filteredUploads.push(uItem);
    }
  }
  try {
    Bot.setProperty("uploads", filteredUploads, "json");
  } catch (e) {}
}

// Permanently invalidate sharing link & stored file record
try {
  Bot.setProperty("file_" + uniqueId, null);
  Bot.setProperty(user.telegramid + "" + uniqueId, null);
  if (targetFileRec) {
    found = true;
    if (targetFileRec.fileId) Bot.setProperty("file_" + targetFileRec.fileId, null);
    if (targetFileRec.telegramUniqueId) Bot.setProperty("file_" + targetFileRec.telegramUniqueId, null);
    if (targetFileRec.uniqueKey) Bot.setProperty("file_" + targetFileRec.uniqueKey, null);
  }
} catch (e) {}

var backKey = [
  [{ text: "📂 Go to My Files", callback_data: "/myfiles 1", style: "primary" }]
];

if (found) {
  Api.sendMessage({
    chat_id: user.telegramid,
    text: "🗑️ <b>File Deleted!</b>\n\nThe file and its sharing link have been permanently deleted.",
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: backKey }
  });
} else {
  Api.sendMessage({
    chat_id: user.telegramid,
    text: "⚠️ <b>File was not found in your list.</b>",
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: backKey }
  });
}
